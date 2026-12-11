import { redirect } from 'next/navigation';

/** Step 0: giving transparency moved to /giving/transparency. /about becomes the site's About page in step 1. */
export default function About() {
  redirect('/giving/transparency');
}
