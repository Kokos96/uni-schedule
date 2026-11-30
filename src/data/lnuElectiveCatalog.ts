import { stableSlug } from '../integrations/universities/normalizers/scheduleNormalizer';

export interface CatalogElective {
  key: string;
  subject: string;
  course: number;
  academicYear: string;
  sourceUrl: string;
}

/** Verified university elective offerings; this catalog does not establish lesson dates or credit dates. */
export const LNU_ELECTIVE_CATALOG: readonly CatalogElective[] = [
  {
    key: `el_${stableSlug('Людина і космос')}`,
    subject: 'Людина і космос',
    course: 3,
    academicYear: '2026/2027',
    sourceUrl: 'https://financial.lnu.edu.ua/wp-content/uploads/2015/10/PERELIK_DVVS_denne_VR_2026-2027_5-6.pdf',
  },
];

export function getLnuCatalogElectives(course?: number): readonly CatalogElective[] {
  return LNU_ELECTIVE_CATALOG.filter((entry) => entry.course === course);
}
