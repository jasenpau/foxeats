import { useLocation, useNavigate } from 'react-router'

/** Router state for links on the Day view to a screen that returns there. */
export const FROM_DAY = { fromDay: true }

/** Returns from a screen that was opened on a Day (the add flow, or an Entry) to that Day. */
export function useBackToDay(date: string): () => void {
  const navigate = useNavigate()
  const openedFromDay = Boolean(useLocation().state?.fromDay)
  return () => {
    // Going back keeps the history clean; without a Day to go back to (e.g. a bookmarked address), open it.
    if (openedFromDay) void navigate(-1)
    else void navigate(`/?date=${date}`, { replace: true })
  }
}
