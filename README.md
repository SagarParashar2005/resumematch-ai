# ResumeMatch AI

A browser-based job description and resume matcher. Paste both documents to compare listed skills, review a heuristic match score, and get suggested resume-bullet rewrites.

## Run locally

Open `index.html` in a modern browser. Matching and saved history run locally in the browser; history is stored in `localStorage`.

The page loads Tailwind CSS and Google Fonts from their CDNs, so those styling resources require an internet connection.

## Notes

- Matching is deterministic and keyword-based; it does not call an AI service.
- The match score is an estimate, not a hiring recommendation.
- Review rewritten bullets carefully and only use statements that accurately reflect your experience.
