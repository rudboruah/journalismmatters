from app.services.research import run_research_pipeline


def run_research_pipeline_job(submission_id: int) -> None:
    run_research_pipeline(submission_id)


# Back-compat for any queued jobs still named this way
def run_link_dossier_job(submission_id: int) -> None:
    run_research_pipeline(submission_id)
