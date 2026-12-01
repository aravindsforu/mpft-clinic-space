import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { backLink, card } from '../components/styles'
import { markTermsViewed } from '../termsViewed'

// Placeholder terms. The real wording would come from the Trust's estates team.
export default function TermsPage() {
  const navigate = useNavigate()

  // Opening this page counts as having seen the terms (needed before a request can be submitted).
  useEffect(() => markTermsViewed(), [])

  // Go back to wherever the user came from (usually the new request form, which keeps their answers).
  // If they opened this page directly, there is no history, so go to the new request form instead.
  function goBack() {
    if (window.history.length > 1) navigate(-1)
    else navigate('/requests/new')
  }

  return (
    <div className="max-w-2xl">
      <button type="button" onClick={goBack} className={backLink + ' cursor-pointer'}>
        Back
      </button>
      <h1 className="mt-6 mb-8">Terms and conditions</h1>
      <div className={card}>
        <ol className="list-decimal pl-6 space-y-3">
          <li>Clinic space is booked for the dates and times shown on the request only.</li>
          <li>Leave the room clean and tidy, and report any damage or faults to the site team.</li>
          <li>The cost of the booking will be charged to the cost code given on the request.</li>
          <li>Tell the estates team as soon as possible if you no longer need the room.</li>
          <li>Do not include patient-identifiable information on the request form.</li>
        </ol>
      </div>
    </div>
  )
}
