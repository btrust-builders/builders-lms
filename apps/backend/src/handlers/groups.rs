use std::collections::{HashMap, HashSet};

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use uuid::Uuid;

use crate::handlers::cohorts::cohort_id;
use crate::handlers::curriculum::db_err;
use crate::handlers::learners::{roster_page, LearnerQuery, Roster};
use crate::middleware::auth::AdminUser;
use crate::models::enrolment::{DeleteEnrolmentsRequest, LearnerPageResponse};
use crate::models::group::{
    group_letter, group_name, AutoGenerateGroupsRequest, AutoGenerateGroupsResponse,
    CohortGroupResponse, CreateGroupRequest, GroupMemberRefResponse, DISCORD_CHANNEL_MAX_LENGTH,
    GROUP_AVATARS, GROUP_NAME_MAX_LENGTH, MAX_GROUP_CAPACITY, MIN_GROUP_CAPACITY,
    RESERVED_GROUP_SLUGS,
};
use crate::models::user::PersonOptionResponse;
use crate::services::slug::{candidates, slugify};
use crate::AppState;

/// A group row before its avatar members are attached — `query_as!` cannot
/// nest, so the members are a second query grouped here.
struct GroupRow {
    id: Uuid,
    slug: String,
    name: String,
    cohort_id: Uuid,
    cohort_slug: String,
    cohort_title: String,
    pathway_slug: String,
    pathway_title: String,
    capacity: i32,
    discord_channel: Option<String>,
    member_count: i32,
    average_progress: i32,
    created_at: chrono::DateTime<chrono::Utc>,
}

/// Every group, or the one with `slug` — newest first, then in cohort order,
/// with the first few members for the avatar row. `within_cohorts` narrows to
/// the groups of those cohorts (the faculty routes' scope).
pub(crate) async fn group_rows(
    state: &AppState,
    slug: Option<&str>,
    within_cohorts: Option<&[Uuid]>,
) -> Result<Vec<CohortGroupResponse>, StatusCode> {
    let rows = sqlx::query_as!(
        GroupRow,
        r#"SELECT g.id, g.slug, g.name, g.cohort_id, c.slug AS cohort_slug,
                  c.title AS cohort_title, c.pathway_slug, p.title AS pathway_title,
                  g.capacity, g.discord_channel,
                  m.member_count AS "member_count!", m.average_progress AS "average_progress!",
                  g.created_at
             FROM cohort_groups g
             JOIN cohorts c ON c.id = g.cohort_id
             JOIN pathways p ON p.slug = c.pathway_slug
            CROSS JOIN LATERAL (
                  SELECT count(*)::int AS member_count,
                         COALESCE(round(avg(e.progress)), 0)::int AS average_progress
                    FROM enrolments e WHERE e.group_id = g.id) m
            WHERE ($1::text IS NULL OR g.slug = $1)
              AND ($2::uuid[] IS NULL OR g.cohort_id = ANY($2))
         ORDER BY g.created_at DESC, c.created_at DESC, g.name, g.id"#,
        slug,
        within_cohorts,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    let ids: Vec<Uuid> = rows.iter().map(|row| row.id).collect();
    let members = sqlx::query!(
        r#"SELECT group_id AS "group_id!", id AS "id!", name AS "name!"
             FROM (SELECT e.group_id, e.id, u.name,
                          row_number() OVER (PARTITION BY e.group_id
                                             ORDER BY e.enrolled_on DESC, e.id) AS rank
                     FROM enrolments e
                     JOIN users u ON u.id = e.user_id
                    WHERE e.group_id = ANY($1)) ranked
            WHERE rank <= $2"#,
        &ids as &[Uuid],
        GROUP_AVATARS,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    let mut by_group: HashMap<Uuid, Vec<GroupMemberRefResponse>> = HashMap::new();
    for m in members {
        by_group
            .entry(m.group_id)
            .or_default()
            .push(GroupMemberRefResponse {
                id: m.id,
                name: m.name,
            });
    }

    Ok(rows
        .into_iter()
        .map(|row| CohortGroupResponse {
            members: by_group.remove(&row.id).unwrap_or_default(),
            id: row.id,
            slug: row.slug,
            name: row.name,
            cohort_id: row.cohort_id,
            cohort_slug: row.cohort_slug,
            cohort_title: row.cohort_title,
            pathway_slug: row.pathway_slug,
            pathway_title: row.pathway_title,
            capacity: row.capacity,
            discord_channel: row.discord_channel,
            member_count: row.member_count,
            average_progress: row.average_progress,
            created_at: row.created_at,
        })
        .collect())
}

/// The groups index. Unfiltered: the page filters by its cohort tab, so an
/// unknown `?cohort=` falls back to All without a second request.
pub async fn list_groups(
    State(state): State<AppState>,
    _admin: AdminUser,
) -> Result<Json<Vec<CohortGroupResponse>>, StatusCode> {
    group_rows(&state, None, None).await.map(Json)
}

/// One group, for the detail header.
pub async fn get_group(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
) -> Result<Json<CohortGroupResponse>, StatusCode> {
    group_rows(&state, Some(&slug), None)
        .await?
        .into_iter()
        .next()
        .map(Json)
        .ok_or(StatusCode::NOT_FOUND)
}

/// A page of a group's members — the shared roster.
pub async fn list_group_members(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Query(query): Query<LearnerQuery>,
) -> Result<Json<LearnerPageResponse>, StatusCode> {
    let group_id = group_id(&state, &slug, None).await?;
    roster_page(&state, Roster::Group(group_id), query.page)
        .await
        .map(Json)
}

/// A Discord channel as stored: trimmed, without a leading `#`, no
/// whitespace, within the column. Blank is `None`; anything else that breaks
/// the rules is a 400 — the column's CHECK says the same.
fn discord_channel(raw: Option<&str>) -> Result<Option<String>, StatusCode> {
    let Some(channel) = raw.map(|c| c.trim().trim_start_matches('#')) else {
        return Ok(None);
    };
    if channel.is_empty() {
        return Ok(None);
    }
    if channel.chars().any(char::is_whitespace)
        || channel.chars().count() > DISCORD_CHANNEL_MAX_LENGTH
    {
        return Err(StatusCode::BAD_REQUEST);
    }
    Ok(Some(channel.to_string()))
}

/// Insert one group with a fresh slug from "<cohort title> <name>". A taken
/// slug retries with the next candidate; a taken NAME in the cohort is the
/// unique index's 23505, answered 409. Returns the new id and slug.
async fn insert_group(
    tx: &mut sqlx::PgTransaction<'_>,
    cohort_id: Uuid,
    cohort_title: &str,
    name: &str,
    capacity: i32,
    discord: Option<&str>,
) -> Result<(Uuid, String), StatusCode> {
    let base = slugify(&format!("{cohort_title} {name}"), "group");
    for slug in candidates(&base, &RESERVED_GROUP_SLUGS) {
        let id = sqlx::query_scalar!(
            r#"INSERT INTO cohort_groups (cohort_id, name, slug, capacity, discord_channel)
                    VALUES ($1, $2, $3, $4, $5)
               ON CONFLICT (slug) DO NOTHING
                 RETURNING id"#,
            cohort_id,
            name,
            &slug,
            capacity,
            discord,
        )
        .fetch_optional(&mut **tx)
        .await
        .map_err(|error| match &error {
            sqlx::Error::Database(db) if db.is_unique_violation() => StatusCode::CONFLICT,
            _ => db_err(error),
        })?;
        if let Some(id) = id {
            return Ok((id, slug));
        }
    }
    Err(StatusCode::CONFLICT)
}

/// Create a group, optionally with members.
///
/// The rules the fixture enforced, here: the name is unique in the cohort
/// (case-insensitively — 409 otherwise), the members must all be in the
/// group's cohort (400 otherwise; the composite FK would refuse them anyway),
/// and there may be no more of them than the capacity. Membership is one
/// column, so placing someone here takes them out of any other group in the
/// cohort — the fixture's exclusive rule, by construction.
pub async fn create_group(
    State(state): State<AppState>,
    _admin: AdminUser,
    Json(req): Json<CreateGroupRequest>,
) -> Result<Json<CohortGroupResponse>, StatusCode> {
    let name = req.name.trim().to_string();
    let discord = discord_channel(req.discord_channel.as_deref())?;
    let mut members = req.enrolment_ids.clone();
    members.sort_unstable();
    members.dedup();

    if name.is_empty()
        || name.chars().count() > GROUP_NAME_MAX_LENGTH
        || !(MIN_GROUP_CAPACITY..=MAX_GROUP_CAPACITY).contains(&req.capacity)
        || members.len() > req.capacity as usize
    {
        return Err(StatusCode::BAD_REQUEST);
    }

    let cohort = sqlx::query!(
        "SELECT id, title FROM cohorts WHERE slug = $1",
        &req.cohort_slug
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let mut tx = state.db.begin().await.map_err(db_err)?;
    let (group_id, slug) = insert_group(
        &mut tx,
        cohort.id,
        &cohort.title,
        &name,
        req.capacity,
        discord.as_deref(),
    )
    .await?;

    let placed = sqlx::query!(
        "UPDATE enrolments SET group_id = $1, updated_at = NOW()
          WHERE cohort_id = $2 AND id = ANY($3)",
        group_id,
        cohort.id,
        &members as &[Uuid],
    )
    .execute(&mut *tx)
    .await
    .map_err(db_err)?;
    if placed.rows_affected() as usize != members.len() {
        // Someone picked a learner who is not in this cohort.
        return Err(StatusCode::BAD_REQUEST);
    }

    tx.commit().await.map_err(db_err)?;
    tracing::info!(group = %name, members = members.len(), "group created");

    group_rows(&state, Some(&slug), None)
        .await?
        .into_iter()
        .next()
        .map(Json)
        .ok_or_else(|| {
            tracing::error!(slug = %slug, "created group missing on re-read");
            StatusCode::INTERNAL_SERVER_ERROR
        })
}

/// Put every unassigned learner of a cohort — or of every cohort — into new
/// groups of at most `capacity`.
///
/// ONLY ADDS: existing groups and their members are never touched, so running
/// it twice does nothing the second time. New groups take the first unused
/// "Homegroup A, B … AA" names, learners are dealt round-robin in enrolment
/// order, and a Discord base becomes `<base>-<letter>`. One transaction: a
/// half-finished generation would leave groups nobody was dealt into.
pub async fn auto_generate_groups(
    State(state): State<AppState>,
    _admin: AdminUser,
    Json(req): Json<AutoGenerateGroupsRequest>,
) -> Result<Json<AutoGenerateGroupsResponse>, StatusCode> {
    if !(MIN_GROUP_CAPACITY..=MAX_GROUP_CAPACITY).contains(&req.capacity) {
        return Err(StatusCode::BAD_REQUEST);
    }
    let discord_base = discord_channel(req.discord_base.as_deref())?;
    let cohort_slug = req.cohort_slug.as_deref().filter(|s| !s.is_empty());

    let cohorts = sqlx::query!(
        "SELECT id, title FROM cohorts WHERE ($1::text IS NULL OR slug = $1)
          ORDER BY created_at DESC, id",
        cohort_slug,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    if cohort_slug.is_some() && cohorts.is_empty() {
        return Err(StatusCode::NOT_FOUND);
    }

    let cohort_ids: Vec<Uuid> = cohorts.iter().map(|c| c.id).collect();
    let mut tx = state.db.begin().await.map_err(db_err)?;

    // Read once for every cohort, not once per cohort: who is unplaced, in
    // enrolment order, and which names are taken.
    let mut pending: HashMap<Uuid, Vec<Uuid>> = HashMap::new();
    for row in sqlx::query!(
        r#"SELECT cohort_id AS "cohort_id!", id FROM enrolments
            WHERE cohort_id = ANY($1) AND group_id IS NULL
         ORDER BY enrolled_on, id"#,
        &cohort_ids as &[Uuid],
    )
    .fetch_all(&mut *tx)
    .await
    .map_err(db_err)?
    {
        pending.entry(row.cohort_id).or_default().push(row.id);
    }

    let mut taken: HashMap<Uuid, HashSet<String>> = HashMap::new();
    for row in sqlx::query!(
        r#"SELECT cohort_id, lower(name) AS "name!" FROM cohort_groups
            WHERE cohort_id = ANY($1)"#,
        &cohort_ids as &[Uuid],
    )
    .fetch_all(&mut *tx)
    .await
    .map_err(db_err)?
    {
        taken.entry(row.cohort_id).or_default().insert(row.name);
    }

    // (enrolment, group) pairs, written in one UPDATE once every group exists.
    let (mut enrolments, mut placements) = (Vec::new(), Vec::new());
    let (mut created, mut touched) = (0, 0);

    for cohort in &cohorts {
        let Some(learners) = pending.get(&cohort.id) else {
            continue;
        };
        let taken = taken.remove(&cohort.id).unwrap_or_default();

        let needed = learners.len().div_ceil(req.capacity as usize);
        let mut groups = Vec::with_capacity(needed);
        let mut index = 0;
        while groups.len() < needed {
            let name = group_name(index);
            if !taken.contains(&name.to_lowercase()) {
                let discord = discord_base
                    .as_deref()
                    .map(|base| format!("{base}-{}", group_letter(index).to_lowercase()));
                let (id, _) = insert_group(
                    &mut tx,
                    cohort.id,
                    &cohort.title,
                    &name,
                    req.capacity,
                    discord.as_deref(),
                )
                .await?;
                groups.push(id);
            }
            index += 1;
        }

        for (i, enrolment) in learners.iter().enumerate() {
            enrolments.push(*enrolment);
            placements.push(groups[i % groups.len()]);
        }
        created += groups.len() as i32;
        touched += 1;
    }

    sqlx::query!(
        "UPDATE enrolments e SET group_id = p.group_id, updated_at = NOW()
           FROM unnest($1::uuid[], $2::uuid[]) AS p(id, group_id)
          WHERE e.id = p.id",
        &enrolments as &[Uuid],
        &placements as &[Uuid],
    )
    .execute(&mut *tx)
    .await
    .map_err(db_err)?;
    let assigned = enrolments.len() as i32;

    tx.commit().await.map_err(db_err)?;
    tracing::info!(
        created,
        assigned,
        cohorts = touched,
        "groups auto-generated"
    );
    Ok(Json(AutoGenerateGroupsResponse {
        created,
        assigned,
        cohorts: touched,
    }))
}

/// Delete a group. Its members return to the cohort unassigned — the
/// foreign key's `ON DELETE SET NULL (group_id)`, which is what the Delete
/// dialog promises.
pub async fn delete_group(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
) -> Result<StatusCode, StatusCode> {
    let deleted = sqlx::query!("DELETE FROM cohort_groups WHERE slug = $1", &slug)
        .execute(&state.db)
        .await
        .map_err(db_err)?;
    if deleted.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }
    Ok(StatusCode::NO_CONTENT)
}

/// Take learners out of THIS GROUP. They stay in the cohort and on the
/// pathway; only `group_id` is cleared.
pub async fn remove_group_members(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Json(req): Json<DeleteEnrolmentsRequest>,
) -> Result<StatusCode, StatusCode> {
    let group_id = group_id(&state, &slug, None).await?;
    sqlx::query!(
        "UPDATE enrolments SET group_id = NULL, updated_at = NOW()
          WHERE group_id = $1 AND id = ANY($2)",
        group_id,
        &req.ids as &[Uuid],
    )
    .execute(&state.db)
    .await
    .map_err(db_err)?;
    Ok(StatusCode::NO_CONTENT)
}

/// Everyone in a cohort, for the Create Group learner picker. Unpaged: it is
/// a picker over one cohort, not a directory.
pub async fn list_cohort_learner_options(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
) -> Result<Json<Vec<PersonOptionResponse>>, StatusCode> {
    let cohort_id = cohort_id(&state, &slug).await?;
    let options = sqlx::query_as!(
        PersonOptionResponse,
        r#"SELECT e.id, u.name, u.email
             FROM enrolments e
             JOIN users u ON u.id = e.user_id
            WHERE e.cohort_id = $1
         ORDER BY u.name, e.id"#,
        cohort_id,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    Ok(Json(options))
}

/// A group's id by slug, or 404. `within_cohorts` narrows to the groups of
/// those cohorts, as in `group_rows`.
pub(crate) async fn group_id(
    state: &AppState,
    slug: &str,
    within_cohorts: Option<&[Uuid]>,
) -> Result<Uuid, StatusCode> {
    sqlx::query_scalar!(
        "SELECT id FROM cohort_groups
          WHERE slug = $1 AND ($2::uuid[] IS NULL OR cohort_id = ANY($2))",
        slug,
        within_cohorts,
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)
}
