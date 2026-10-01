use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// Closed vocabularies, mirroring the CHECKs in
/// `20261001053407_create_curriculum_and_enrolments.sql` and the `as const`
/// arrays in `apps/frontend/lib/types/pathways.ts`. The Rust copies exist only
/// so a bad value is a 400 here rather than a 23514 surfaced as a 500.
pub const CODE_LANGUAGES: [&str; 5] = ["Python", "Javascript", "Solidity", "Rust", "Plain Text"];
pub const PUBLISH_TIMINGS: [&str; 2] = ["date", "days"];

/// `weekSchema` bounds in `apps/frontend/lib/validation/pathways.ts`, which are
/// also the column widths.
pub const WEEK_TITLE_MAX_LENGTH: usize = 100;
pub const WEEK_DESCRIPTION_MAX_LENGTH: usize = 100;
pub const LECTURE_TITLE_MAX_LENGTH: usize = 120;
pub const LECTURE_DESCRIPTION_MAX_LENGTH: usize = 200;
pub const MAX_DAYS_AFTER_ENROLMENT: i32 = 365;
pub const TIMEZONE_MAX_LENGTH: usize = 64;
pub const TIMEZONE_LABEL_MAX_LENGTH: usize = 120;

/// A lecture content block.
///
/// An enum with `#[serde(tag = "kind")]` rather than a struct of seven
/// optionals, so ts-rs emits the actual discriminated union the frontend
/// already has in `lib/types/pathways.ts` — not a lookalike where a heading
/// could carry a `language`. Serde then validates `kind` on the way in for
/// free, and `lecture_blocks_shape_valid` enforces the same shape in the
/// database, which is what makes the row-to-enum mapping total.
#[derive(Debug, Serialize, Deserialize, ts_rs::TS)]
#[serde(tag = "kind", rename_all = "lowercase")]
#[ts(export)]
pub enum Block {
    Heading {
        id: Uuid,
        text: String,
    },
    Paragraph {
        id: Uuid,
        text: String,
    },
    Image {
        id: Uuid,
        url: String,
        alt: String,
    },
    Video {
        id: Uuid,
        url: String,
    },
    Document {
        id: Uuid,
        url: String,
        name: String,
    },
    Link {
        id: Uuid,
        url: String,
    },
    Code {
        id: Uuid,
        text: String,
        language: String,
    },
}

/// A block's column values, for the one place that writes them.
pub struct BlockColumns<'a> {
    pub kind: &'a str,
    pub text: Option<&'a str>,
    pub url: Option<&'a str>,
    pub alt: Option<&'a str>,
    pub name: Option<&'a str>,
    pub language: Option<&'a str>,
}

impl Block {
    /// Enum to columns.
    ///
    /// Here rather than in the handler, and next to `from_columns` below,
    /// because the two are inverses: writing them out in two separate `match`
    /// arms in two places is a list typed twice that nothing checks agree.
    /// `lecture_blocks_shape_valid` is the third statement of the same shape,
    /// and it is the one that makes `from_columns`' errors unreachable.
    pub fn columns(&self) -> BlockColumns<'_> {
        let empty = BlockColumns {
            kind: "",
            text: None,
            url: None,
            alt: None,
            name: None,
            language: None,
        };
        match self {
            Block::Heading { text, .. } => BlockColumns {
                kind: "heading",
                text: Some(text),
                ..empty
            },
            Block::Paragraph { text, .. } => BlockColumns {
                kind: "paragraph",
                text: Some(text),
                ..empty
            },
            Block::Image { url, alt, .. } => BlockColumns {
                kind: "image",
                url: Some(url),
                alt: Some(alt),
                ..empty
            },
            Block::Video { url, .. } => BlockColumns {
                kind: "video",
                url: Some(url),
                ..empty
            },
            Block::Document { url, name, .. } => BlockColumns {
                kind: "document",
                url: Some(url),
                name: Some(name),
                ..empty
            },
            Block::Link { url, .. } => BlockColumns {
                kind: "link",
                url: Some(url),
                ..empty
            },
            Block::Code { text, language, .. } => BlockColumns {
                kind: "code",
                text: Some(text),
                language: Some(language),
                ..empty
            },
        }
    }

    /// Columns to enum.
    ///
    /// `None` only if `lecture_blocks_shape_valid` has been dropped — the
    /// CHECK guarantees every kind's columns are present, which is what makes
    /// this total in practice.
    #[allow(clippy::too_many_arguments)]
    pub fn from_columns(
        id: Uuid,
        kind: &str,
        text: Option<String>,
        url: Option<String>,
        alt: Option<String>,
        name: Option<String>,
        language: Option<String>,
    ) -> Option<Self> {
        Some(match kind {
            "heading" => Block::Heading { id, text: text? },
            "paragraph" => Block::Paragraph { id, text: text? },
            "image" => Block::Image {
                id,
                url: url?,
                alt: alt?,
            },
            "video" => Block::Video { id, url: url? },
            "document" => Block::Document {
                id,
                url: url?,
                name: name?,
            },
            "link" => Block::Link { id, url: url? },
            "code" => Block::Code {
                id,
                text: text?,
                language: language?,
            },
            _ => return None,
        })
    }
}

/// One lecture as the curriculum list renders it — no blocks.
///
/// The tab draws a title, a description and an item count; it never reads
/// block content. `WeekItem.blocks`' own docblock asks for exactly this split
/// "once it is fetched separately from the curriculum list".
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LectureResponse {
    pub id: Uuid,
    pub title: String,
    pub description: String,
}

/// One lecture with its content, for the editor.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LectureDetailResponse {
    pub id: Uuid,
    pub title: String,
    pub description: String,
    /// The breadcrumb on the content page reads `Pathway / Week Title`, so the
    /// parent's title rides along rather than costing a second request.
    pub week_title: String,
    pub pathway_title: String,
    pub blocks: Vec<Block>,
}

/// One week of a curriculum.
///
/// No `label`: `W.01` is derived from array position by `weekLabel(index)` and
/// renumbered on every reorder. Sending it would be a second source of truth.
///
/// No `timing` sentence either — that is rendered from the fields below at read
/// time, and `"12 hours ago"` is relative to *read* time, which has no business
/// in a cacheable payload.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CurriculumWeekResponse {
    pub id: Uuid,
    pub title: String,
    pub description: String,
    pub published: bool,
    pub published_at: Option<chrono::DateTime<chrono::Utc>>,
    pub scheduled: bool,
    pub publish_by: String,
    pub publish_date: Option<chrono::NaiveDate>,
    pub publish_time: Option<chrono::NaiveTime>,
    pub timezone: String,
    pub timezone_label: String,
    pub days_after_enrolment: Option<i32>,
    pub lectures: Vec<LectureResponse>,
}

/// Create a week. Position is the server's business — a new week appends.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CreateWeekRequest {
    pub title: String,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub scheduled: Option<bool>,
    #[serde(default)]
    pub publish_by: Option<String>,
    #[serde(default)]
    pub publish_date: Option<chrono::NaiveDate>,
    #[serde(default)]
    pub publish_time: Option<chrono::NaiveTime>,
    #[serde(default)]
    pub timezone: Option<String>,
    #[serde(default)]
    pub timezone_label: Option<String>,
    #[serde(default)]
    pub days_after_enrolment: Option<i32>,
}

#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CreateLectureRequest {
    pub title: String,
    #[serde(default)]
    pub description: Option<String>,
}

/// Replace a lecture's whole block document.
///
/// Whole-document rather than a diff, because block ids are minted client-side
/// by `crypto.randomUUID()` and `createPathway`'s docblock already sets the
/// rule: ids a client minted are not ours to trust. The server regenerates
/// them, which also makes ordering and deletion free.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ReplaceBlocksRequest {
    pub blocks: Vec<Block>,
}
