use axum::{
    extract::{Path, State},
    http::StatusCode,
    Json,
};
use std::collections::HashMap;
use uuid::Uuid;

use crate::middleware::auth::AdminUser;
use crate::models::curriculum::{
    Block, CreateLectureRequest, CreateWeekRequest, CurriculumWeekResponse, LectureDetailResponse,
    LectureResponse, ReplaceBlocksRequest, CODE_LANGUAGES, LECTURE_DESCRIPTION_MAX_LENGTH,
    LECTURE_TITLE_MAX_LENGTH, MAX_DAYS_AFTER_ENROLMENT, PUBLISH_TIMINGS, TIMEZONE_LABEL_MAX_LENGTH,
    TIMEZONE_MAX_LENGTH, WEEK_DESCRIPTION_MAX_LENGTH, WEEK_TITLE_MAX_LENGTH,
};
use crate::AppState;

/// Turn a database error into a 500, and say what it was.
///
/// Every `.map_err(|_| INTERNAL_SERVER_ERROR)` in this crate threw the
/// `sqlx::Error` away, so a 500 from any of these endpoints had no cause
/// anywhere in the log and could only be diagnosed by reproducing it.
pub fn db_err(error: sqlx::Error) -> StatusCode {
    internal("query")(error)
}

/// `db_err` for any other error: log it with what was being attempted, then
/// 500. `context` is a static string so it is a stable filter value.
pub fn internal<E: std::fmt::Display>(context: &'static str) -> impl FnOnce(E) -> StatusCode {
    move |error| {
        tracing::error!(error = %error, context, "internal error");
        StatusCode::INTERNAL_SERVER_ERROR
    }
}

/// `db_err`, except a foreign-key violation is a 404: the row the write
/// referenced (a pathway, a provider) does not exist.
pub fn fk_or_db_err(error: sqlx::Error) -> StatusCode {
    match &error {
        sqlx::Error::Database(db) if db.is_foreign_key_violation() => StatusCode::NOT_FOUND,
        _ => db_err(error),
    }
}

/// The Curriculum tab's whole tree, weeks then lectures.
///
/// Two queries for the tree — three counting the existence guard above — and
/// not N+1: `query_as!` maps result columns onto a
/// flat struct and cannot nest, so the alternatives were a JOIN with every
/// week's columns repeated per lecture and left-joined `Option`s to unwrap, or
/// this. Lectures come back with `= ANY($1)` — the idiom `seed.rs` already
/// uses — and are grouped in Rust. Each `ORDER BY` is applied before the
/// grouping, so every `Vec` arrives ordered and nothing is sorted here.
///
/// Blocks are deliberately absent: the tab renders a title, a description and
/// a count, and `WeekItem.blocks`' own docblock asks for them to be fetched
/// separately from the list.
pub async fn get_curriculum(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
) -> Result<Json<Vec<CurriculumWeekResponse>>, StatusCode> {
    require_pathway(&state, &slug).await?;
    curriculum_weeks(&state, &slug).await.map(Json)
}

/// The tree itself, for a pathway the caller has already resolved — the admin
/// route above and the faculty one, which checks its own access first. An
/// unknown slug is simply no weeks.
pub(crate) async fn curriculum_weeks(
    state: &AppState,
    slug: &str,
) -> Result<Vec<CurriculumWeekResponse>, StatusCode> {
    let weeks = sqlx::query!(
        r#"SELECT id, title, description, published, published_at, scheduled,
                  publish_by, publish_date, publish_time, timezone,
                  timezone_label, days_after_enrolment
             FROM pathway_weeks
            WHERE pathway_slug = $1
         ORDER BY position, created_at, id"#,
        slug
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    let week_ids: Vec<Uuid> = weeks.iter().map(|week| week.id).collect();

    let lectures = sqlx::query!(
        r#"SELECT id, week_id, title, description
             FROM pathway_lectures
            WHERE week_id = ANY($1)
         ORDER BY position, created_at, id"#,
        &week_ids as &[Uuid]
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    let mut by_week: HashMap<Uuid, Vec<LectureResponse>> = HashMap::new();
    for lecture in lectures {
        by_week
            .entry(lecture.week_id)
            .or_default()
            .push(LectureResponse {
                id: lecture.id,
                title: lecture.title,
                description: lecture.description,
            });
    }

    let tree = weeks
        .into_iter()
        .map(|week| CurriculumWeekResponse {
            lectures: by_week.remove(&week.id).unwrap_or_default(),
            id: week.id,
            title: week.title,
            description: week.description,
            published: week.published,
            published_at: week.published_at,
            scheduled: week.scheduled,
            publish_by: week.publish_by,
            publish_date: week.publish_date,
            publish_time: week.publish_time,
            timezone: week.timezone,
            timezone_label: week.timezone_label,
            days_after_enrolment: week.days_after_enrolment,
        })
        .collect();

    Ok(tree)
}

pub async fn create_week(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Json(req): Json<CreateWeekRequest>,
) -> Result<Json<CurriculumWeekResponse>, StatusCode> {
    require_pathway(&state, &slug).await?;

    let title = req.title.trim().to_string();
    let description = req.description.unwrap_or_default().trim().to_string();
    let publish_by = req.publish_by.unwrap_or_else(|| "date".to_string());
    let timezone = req.timezone.unwrap_or_default();
    let timezone_label = req.timezone_label.unwrap_or_default();

    if title.is_empty()
        || title.len() > WEEK_TITLE_MAX_LENGTH
        || description.len() > WEEK_DESCRIPTION_MAX_LENGTH
        || !PUBLISH_TIMINGS.contains(&publish_by.as_str())
        || timezone.len() > TIMEZONE_MAX_LENGTH
        || timezone_label.len() > TIMEZONE_LABEL_MAX_LENGTH
        || req
            .days_after_enrolment
            .is_some_and(|days| !(0..=MAX_DAYS_AFTER_ENROLMENT).contains(&days))
    {
        return Err(StatusCode::BAD_REQUEST);
    }

    // Appends. `COALESCE(MAX(position) + 1, 0)` rather than a count, so a
    // curriculum with gaps — which deletes deliberately leave — still appends
    // past the end instead of colliding.
    let week = sqlx::query!(
        r#"INSERT INTO pathway_weeks (pathway_slug, position, title, description,
                                      scheduled, publish_by, publish_date,
                                      publish_time, timezone, timezone_label,
                                      days_after_enrolment)
                VALUES ($1::varchar,
                        (SELECT COALESCE(MAX(position) + 1, 0) FROM pathway_weeks
                          WHERE pathway_slug = $1::varchar),
                        $2, $3, $4, $5, $6, $7, $8, $9, $10)
             RETURNING id, title, description, published, published_at, scheduled,
                       publish_by, publish_date, publish_time, timezone,
                       timezone_label, days_after_enrolment"#,
        &slug,
        &title,
        &description,
        req.scheduled.unwrap_or(false),
        &publish_by,
        req.publish_date,
        req.publish_time,
        &timezone,
        &timezone_label,
        req.days_after_enrolment,
    )
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;

    tracing::info!(pathway = %slug, week = %week.id, "week created");

    Ok(Json(CurriculumWeekResponse {
        lectures: Vec::new(),
        id: week.id,
        title: week.title,
        description: week.description,
        published: week.published,
        published_at: week.published_at,
        scheduled: week.scheduled,
        publish_by: week.publish_by,
        publish_date: week.publish_date,
        publish_time: week.publish_time,
        timezone: week.timezone,
        timezone_label: week.timezone_label,
        days_after_enrolment: week.days_after_enrolment,
    }))
}

/// Delete a week. Its lectures and their blocks go with it, by `ON DELETE
/// CASCADE` — the same thing that happened when the fixture spliced the week
/// out of its array.
///
/// Positions are NOT renumbered. They are a sort key with no uniqueness
/// requirement, and the `W.01` label is derived from array index at render
/// time, so a gap is invisible.
pub async fn delete_week(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path((slug, week_id)): Path<(String, Uuid)>,
) -> Result<StatusCode, StatusCode> {
    let deleted = sqlx::query!(
        "DELETE FROM pathway_weeks WHERE id = $1 AND pathway_slug = $2",
        week_id,
        &slug
    )
    .execute(&state.db)
    .await
    .map_err(db_err)?;

    if deleted.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// Duplicate a week, its lectures and all their blocks, immediately after the
/// source.
///
/// The server reads the source's position rather than taking one from the
/// client: a client-sent position is a lost update the moment two admins
/// duplicate at once.
///
/// This is a DEEP copy at every level, and that silently fixes a fixture bug.
/// `duplicateWeek` copied the blocks array while `duplicateWeekItem` aliased
/// it — an asymmetry the fixture only survived because the editor replaces
/// blocks wholesale. `INSERT ... SELECT` is a copy by construction, so both
/// endpoints behave the same. Do not "restore" the old behaviour.
pub async fn duplicate_week(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path((slug, week_id)): Path<(String, Uuid)>,
) -> Result<Json<CurriculumWeekResponse>, StatusCode> {
    let mut tx = state.db.begin().await.map_err(db_err)?;

    let source = sqlx::query!(
        "SELECT position FROM pathway_weeks WHERE id = $1 AND pathway_slug = $2",
        week_id,
        &slug
    )
    .fetch_optional(&mut *tx)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;

    sqlx::query!(
        "UPDATE pathway_weeks SET position = position + 1
          WHERE pathway_slug = $1 AND position > $2",
        &slug,
        source.position
    )
    .execute(&mut *tx)
    .await
    .map_err(db_err)?;

    // `published` forced false and `published_at` NULL: a copy is not
    // published, whatever the original was. The timing columns copy verbatim,
    // matching the fixture.
    let week = sqlx::query!(
        r#"INSERT INTO pathway_weeks (pathway_slug, position, title, description,
                                      published, published_at, scheduled,
                                      publish_by, publish_date, publish_time,
                                      timezone, timezone_label, days_after_enrolment)
                SELECT pathway_slug, position + 1, title || ' (copy)', description,
                       FALSE, NULL, scheduled, publish_by, publish_date,
                       publish_time, timezone, timezone_label, days_after_enrolment
                  FROM pathway_weeks WHERE id = $1
             RETURNING id, title, description, published, published_at, scheduled,
                       publish_by, publish_date, publish_time, timezone,
                       timezone_label, days_after_enrolment"#,
        week_id
    )
    .fetch_one(&mut *tx)
    .await
    .map_err(db_err)?;

    let copied = sqlx::query!(
        r#"INSERT INTO pathway_lectures (week_id, position, title, description)
                SELECT $1, position, title, description
                  FROM pathway_lectures WHERE week_id = $2
              ORDER BY position, created_at, id
             RETURNING id, (SELECT id FROM pathway_lectures src
                             WHERE src.week_id = $2
                               AND src.position = pathway_lectures.position
                             LIMIT 1) AS "source_id!""#,
        week.id,
        week_id
    )
    .fetch_all(&mut *tx)
    .await
    .map_err(db_err)?;

    for row in &copied {
        sqlx::query!(
            r#"INSERT INTO lecture_blocks (lecture_id, position, kind, text, url,
                                           alt, name, language)
                    SELECT $1, position, kind, text, url, alt, name, language
                      FROM lecture_blocks WHERE lecture_id = $2"#,
            row.id,
            row.source_id
        )
        .execute(&mut *tx)
        .await
        .map_err(db_err)?;
    }

    tx.commit().await.map_err(db_err)?;

    let lectures = week_lectures(&state, week.id).await?;
    tracing::info!(pathway = %slug, week = %week.id, "week duplicated");

    Ok(Json(CurriculumWeekResponse {
        lectures,
        id: week.id,
        title: week.title,
        description: week.description,
        published: week.published,
        published_at: week.published_at,
        scheduled: week.scheduled,
        publish_by: week.publish_by,
        publish_date: week.publish_date,
        publish_time: week.publish_time,
        timezone: week.timezone,
        timezone_label: week.timezone_label,
        days_after_enrolment: week.days_after_enrolment,
    }))
}

pub async fn create_lecture(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path((slug, week_id)): Path<(String, Uuid)>,
    Json(req): Json<CreateLectureRequest>,
) -> Result<Json<LectureResponse>, StatusCode> {
    let title = req.title.trim().to_string();
    // The fixture's `addWeekItem` hardcoded this; the wizard supplies its own.
    let description = req
        .description
        .unwrap_or_else(|| "Brief description of lecture".to_string())
        .trim()
        .to_string();

    if title.is_empty()
        || title.len() > LECTURE_TITLE_MAX_LENGTH
        || description.len() > LECTURE_DESCRIPTION_MAX_LENGTH
    {
        return Err(StatusCode::BAD_REQUEST);
    }

    // The ownership check is the INSERT's own SELECT rather than a separate
    // EXISTS: a standalone check outside a transaction leaves a window where
    // the week is deleted between proving it exists and inserting into it,
    // which fails the foreign key as a 500 where 404 is the honest answer.
    // Six other handlers already fold the guard into the statement that does
    // the work; this is the last one that did not.
    let lecture = sqlx::query_as!(
        LectureResponse,
        r#"INSERT INTO pathway_lectures (week_id, position, title, description)
                SELECT w.id,
                       (SELECT COALESCE(MAX(position) + 1, 0) FROM pathway_lectures
                         WHERE week_id = w.id),
                       $3, $4
                  FROM pathway_weeks w
                 WHERE w.id = $1 AND w.pathway_slug = $2
             RETURNING id, title, description"#,
        week_id,
        &slug,
        &title,
        &description
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(lecture))
}

pub async fn delete_lecture(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path((slug, lecture_id)): Path<(String, Uuid)>,
) -> Result<StatusCode, StatusCode> {
    let deleted = sqlx::query!(
        r#"DELETE FROM pathway_lectures
            WHERE id = $1
              AND week_id IN (SELECT id FROM pathway_weeks WHERE pathway_slug = $2)"#,
        lecture_id,
        &slug
    )
    .execute(&state.db)
    .await
    .map_err(db_err)?;

    if deleted.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// Duplicate a lecture and its blocks, immediately after the source. Deep, for
/// the reason `duplicate_week` gives.
pub async fn duplicate_lecture(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path((slug, lecture_id)): Path<(String, Uuid)>,
) -> Result<Json<LectureResponse>, StatusCode> {
    let mut tx = state.db.begin().await.map_err(db_err)?;

    let source = sqlx::query!(
        r#"SELECT l.week_id, l.position
             FROM pathway_lectures l
             JOIN pathway_weeks w ON w.id = l.week_id
            WHERE l.id = $1 AND w.pathway_slug = $2"#,
        lecture_id,
        &slug
    )
    .fetch_optional(&mut *tx)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;

    sqlx::query!(
        "UPDATE pathway_lectures SET position = position + 1
          WHERE week_id = $1 AND position > $2",
        source.week_id,
        source.position
    )
    .execute(&mut *tx)
    .await
    .map_err(db_err)?;

    let lecture = sqlx::query!(
        r#"INSERT INTO pathway_lectures (week_id, position, title, description)
                SELECT week_id, position + 1, title || ' (copy)', description
                  FROM pathway_lectures WHERE id = $1
             RETURNING id, title, description"#,
        lecture_id
    )
    .fetch_one(&mut *tx)
    .await
    .map_err(db_err)?;

    sqlx::query!(
        r#"INSERT INTO lecture_blocks (lecture_id, position, kind, text, url, alt, name, language)
                SELECT $1, position, kind, text, url, alt, name, language
                  FROM lecture_blocks WHERE lecture_id = $2"#,
        lecture.id,
        lecture_id
    )
    .execute(&mut *tx)
    .await
    .map_err(db_err)?;

    tx.commit().await.map_err(db_err)?;

    Ok(Json(LectureResponse {
        id: lecture.id,
        title: lecture.title,
        description: lecture.description,
    }))
}

/// One lecture with its content, plus the two titles the breadcrumb needs.
pub async fn get_lecture(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path((slug, lecture_id)): Path<(String, Uuid)>,
) -> Result<Json<LectureDetailResponse>, StatusCode> {
    let lecture = sqlx::query!(
        r#"SELECT l.id, l.title, l.description,
                  w.title AS week_title, p.title AS pathway_title
             FROM pathway_lectures l
             JOIN pathway_weeks w ON w.id = l.week_id
             JOIN pathways p ON p.slug = w.pathway_slug
            WHERE l.id = $1 AND w.pathway_slug = $2"#,
        lecture_id,
        &slug
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let rows = sqlx::query!(
        r#"SELECT id, kind, text, url, alt, name, language
             FROM lecture_blocks
            WHERE lecture_id = $1
         ORDER BY position, created_at, id"#,
        lecture_id
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    let mut blocks = Vec::with_capacity(rows.len());
    for row in rows {
        // `None` means `lecture_blocks_shape_valid` was dropped — see
        // `Block::from_columns`.
        let block = Block::from_columns(
            row.id,
            &row.kind,
            row.text,
            row.url,
            row.alt,
            row.name,
            row.language,
        )
        .ok_or_else(|| {
            tracing::error!(block_id = %row.id, kind = %row.kind, "lecture block row has an invalid shape");
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
        blocks.push(block);
    }

    Ok(Json(LectureDetailResponse {
        id: lecture.id,
        title: lecture.title,
        description: lecture.description,
        week_title: lecture.week_title,
        pathway_title: lecture.pathway_title,
        blocks,
    }))
}

/// Replace a lecture's whole block document.
///
/// Delete-then-insert inside one transaction, not a diff. Block ids arrive
/// minted by the client's `crypto.randomUUID()`, and this crate does not trust
/// client ids — the server generates new ones, which also makes ordering and
/// deletion fall out for free. Returns 204 rather than the new list so the
/// editor is not forced to re-key its React list mid-typing.
pub async fn replace_blocks(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path((slug, lecture_id)): Path<(String, Uuid)>,
    Json(req): Json<ReplaceBlocksRequest>,
) -> Result<StatusCode, StatusCode> {
    for block in &req.blocks {
        if let Block::Code { language, .. } = block {
            if !CODE_LANGUAGES.contains(&language.as_str()) {
                return Err(StatusCode::BAD_REQUEST);
            }
        }
    }

    let mut tx = state.db.begin().await.map_err(db_err)?;

    let owned = sqlx::query_scalar!(
        r#"SELECT EXISTS(
               SELECT 1 FROM pathway_lectures l
                 JOIN pathway_weeks w ON w.id = l.week_id
                WHERE l.id = $1 AND w.pathway_slug = $2)"#,
        lecture_id,
        &slug
    )
    .fetch_one(&mut *tx)
    .await
    .map_err(db_err)?
    .unwrap_or(false);

    if !owned {
        return Err(StatusCode::NOT_FOUND);
    }

    sqlx::query!(
        "DELETE FROM lecture_blocks WHERE lecture_id = $1",
        lecture_id
    )
    .execute(&mut *tx)
    .await
    .map_err(db_err)?;

    // One statement regardless of document length. The editor autosaves the
    // whole document on every pause in typing, so a per-block INSERT made the
    // save cost — and the DELETE's row locks — scale linearly with the
    // lecture: a 100-block page was 104 round trips. `unnest` over parallel
    // arrays keeps it at one, and keeps the query a literal so `query!` still
    // checks it at compile time (a `QueryBuilder` would drop it out of the
    // offline cache CI depends on).
    let mut kinds = Vec::with_capacity(req.blocks.len());
    let mut texts = Vec::with_capacity(req.blocks.len());
    let mut urls = Vec::with_capacity(req.blocks.len());
    let mut alts = Vec::with_capacity(req.blocks.len());
    let mut names = Vec::with_capacity(req.blocks.len());
    let mut languages = Vec::with_capacity(req.blocks.len());

    for block in &req.blocks {
        let columns = block.columns();
        kinds.push(columns.kind.to_string());
        texts.push(columns.text.map(str::to_string));
        urls.push(columns.url.map(str::to_string));
        alts.push(columns.alt.map(str::to_string));
        names.push(columns.name.map(str::to_string));
        languages.push(columns.language.map(str::to_string));
    }

    sqlx::query!(
        r#"INSERT INTO lecture_blocks (lecture_id, position, kind, text, url, alt, name, language)
                SELECT $1, ordinality - 1, kind, text, url, alt, name, language
                  FROM unnest($2::text[], $3::text[], $4::text[], $5::text[],
                              $6::text[], $7::text[])
                       WITH ORDINALITY AS t(kind, text, url, alt, name, language, ordinality)"#,
        lecture_id,
        &kinds,
        &texts as &[Option<String>],
        &urls as &[Option<String>],
        &alts as &[Option<String>],
        &names as &[Option<String>],
        &languages as &[Option<String>],
    )
    .execute(&mut *tx)
    .await
    .map_err(db_err)?;

    tx.commit().await.map_err(db_err)?;

    Ok(StatusCode::NO_CONTENT)
}

/// 404 for an unknown pathway, so a bad slug does not render as an empty
/// curriculum.
async fn require_pathway(state: &AppState, slug: &str) -> Result<(), StatusCode> {
    let exists = sqlx::query_scalar!(
        "SELECT EXISTS(SELECT 1 FROM pathways WHERE slug = $1)",
        slug
    )
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?
    .unwrap_or(false);

    if exists {
        Ok(())
    } else {
        Err(StatusCode::NOT_FOUND)
    }
}

async fn week_lectures(
    state: &AppState,
    week_id: Uuid,
) -> Result<Vec<LectureResponse>, StatusCode> {
    let rows = sqlx::query!(
        r#"SELECT id, title, description FROM pathway_lectures
            WHERE week_id = $1 ORDER BY position, created_at, id"#,
        week_id
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    Ok(rows
        .into_iter()
        .map(|row| LectureResponse {
            id: row.id,
            title: row.title,
            description: row.description,
        })
        .collect())
}
