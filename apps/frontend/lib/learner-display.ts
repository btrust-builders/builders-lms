/** A learner's faculty profile, by the ENROLMENT id every roster row and at-risk row carries. */
export const facultyStudentHref = (enrolmentId: string) =>
  `/dashboard/students/${encodeURIComponent(enrolmentId)}`;
