/**
 * Who may read or change which college surface. Owned by this plain module so
 * the API guard, the page guard and the navigation all read one list.
 */
export const PLACEMENT_ROLES = ["COLLEGE_ADMIN", "PLACEMENT"] as const;
export const LIBRARY_ROLES = ["COLLEGE_ADMIN", "LIBRARIAN"] as const;
export const ACADEMIC_ROLES = ["COLLEGE_ADMIN", "FACULTY", "PLACEMENT"] as const;
export const ADMIN_ROLES = ["COLLEGE_ADMIN"] as const;
