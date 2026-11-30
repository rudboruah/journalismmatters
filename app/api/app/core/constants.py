USER_ROLES = ("admin", "editor", "contributor")
# Publishing lives on stories — nominations stop at accepted / rejected.
SUBMISSION_STATUSES = ("new", "in_review", "needs_info", "accepted", "rejected")
CASE_TYPES = ("impact", "bearing_witness", "both", "unclear")
RELATIONSHIPS = ("reporter", "editor", "outlet_staff", "reader", "subject_or_source", "other")
FUNDING_CATEGORIES = ("public", "platform", "philanthropy", "reader", "invest", "ownership")

EDITORIAL_SEAL_ROLES = (
    "Head of Editorial & Curation",
    "Research & Verification Manager",
    "Editorial Board Reviewer",
)

VERIFICATION_CHECKS = [
    {
        "key": "author_identity_confirmed",
        "label": "Author identity checked",
        "hint": "Name and social profiles match the byline / newsroom page.",
    },
    {
        "key": "outlet_verified",
        "label": "Outlet verified",
        "hint": "Publication exists and is a known independent / public-interest outlet.",
    },
    {
        "key": "original_reporting_checked",
        "label": "Original reporting opened",
        "hint": "Story URL loads and matches the nominated title.",
    },
    {
        "key": "witness_claim_clear",
        "label": "Bearing-witness claim is clear",
        "hint": "What was documented / put on the record is specific.",
    },
    {
        "key": "impact_claim_clear",
        "label": "Impact claim is clear",
        "hint": "What changed is stated as a concrete outcome, not vague praise.",
    },
    {
        "key": "impact_evidence_independent",
        "label": "Independent evidence of change",
        "hint": "Official notice, coverage elsewhere, or primary document supports the outcome.",
    },
    {
        "key": "causality_cautious",
        "label": "Causality treated carefully",
        "hint": "Contribution of the journalism is plausible; overclaim flagged if needed.",
    },
    {
        "key": "ready_to_accept",
        "label": "Ready to accept for the site",
        "hint": "Enough verified material to draft an impact / witness case page.",
    },
]

DESK_PAGES = [
    {
        "key": "overview",
        "label": "Overview",
        "path": "/desk",
        "description": "Dashboard with submission and story counts",
        "sort_order": 10,
    },
    {
        "key": "submissions",
        "label": "Submissions",
        "path": "/desk/submissions",
        "description": "Review and manage story nominations",
        "sort_order": 20,
    },
    {
        "key": "stories",
        "label": "Stories",
        "path": "/desk/stories",
        "description": "Publish, feature, and edit impact stories",
        "sort_order": 30,
    },
    {
        "key": "admin",
        "label": "Admin",
        "path": "/desk/admin",
        "description": "Manage users and role access to desk pages",
        "sort_order": 100,
    },
]

DEFAULT_ROLE_PAGE_ACCESS = {
    "admin": ["overview", "submissions", "stories", "admin"],
    "editor": ["overview", "submissions", "stories"],
    "contributor": ["overview", "submissions"],
}


def slugify(input_str: str) -> str:
    import re
    import unicodedata

    s = unicodedata.normalize("NFKD", input_str)
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = s.lower()
    s = re.sub(r"[^a-z0-9]+", "-", s)
    return s.strip("-")
