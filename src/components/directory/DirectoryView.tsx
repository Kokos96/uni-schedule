import React, { useState } from 'react';
import { CalendarBlank, DoorOpen, Users } from '@phosphor-icons/react';
import type { UseAcademicCalendarResult } from '../../hooks/useAcademicCalendar';
import type { StudentSelection } from '../../integrations/universities/types';
import type { Classroom, ScheduleDay, Teacher } from '../../types';
import {
  classroomsData as defaultClassroomsData,
  classroomsMap as defaultClassroomsMap,
  scheduleData as defaultScheduleData,
  teachersData as defaultTeachersData,
  teachersMap as defaultTeachersMap,
} from '../../utils/schedule';
import { ClassroomsList } from '../classrooms/ClassroomsList';
import { PageTransition } from '../motion/MotionPrimitives';
import { TeachersList } from '../teachers/TeachersList';
import { MetaChip } from '../ui/Badge';
import { EditorialUnderline } from '../ui/EditorialOrnaments';
import { SegmentedControl } from '../ui/SegmentedControl';
import { AcademicCalendarDirectory } from './AcademicCalendarDirectory';

export type DirectorySection = 'teachers' | 'classrooms' | 'academic';

const SECTION_ORDER: Record<DirectorySection, number> = {
  teachers: 0,
  classrooms: 1,
  academic: 2,
};

export interface DirectoryViewProps {
  initialSection?: DirectorySection;
  teachers?: readonly Teacher[];
  classrooms?: readonly Classroom[];
  schedule?: readonly ScheduleDay[];
  teachersMap?: Map<string, Teacher>;
  classroomsMap?: Map<string, Classroom>;
  academicCalendar?: UseAcademicCalendarResult;
  academicProfile?: StudentSelection;
  todayIso?: string;
}

export const DirectoryView: React.FC<DirectoryViewProps> = ({
  initialSection = 'teachers',
  teachers = defaultTeachersData,
  classrooms = defaultClassroomsData,
  schedule = defaultScheduleData,
  teachersMap = defaultTeachersMap,
  classroomsMap = defaultClassroomsMap,
  academicCalendar,
  academicProfile,
  todayIso = new Date().toISOString().slice(0, 10),
}) => {
  const [section, setSection] = useState<DirectorySection>(initialSection);
  const [direction, setDirection] = useState(1);

  const handleSectionChange = (next: DirectorySection) => {
    setDirection(SECTION_ORDER[next] >= SECTION_ORDER[section] ? 1 : -1);
    setSection(next);
  };

  const options = [
    {
      value: 'teachers' as const,
      label: 'Викладачі',
      icon: <Users weight="duotone" className="h-4 w-4" />,
    },
    {
      value: 'classrooms' as const,
      label: 'Аудиторії',
      icon: <DoorOpen weight="duotone" className="h-4 w-4" />,
    },
    ...(academicCalendar
      ? [
          {
            value: 'academic' as const,
            label: 'Календар',
            icon: <CalendarBlank weight="duotone" className="h-4 w-4" />,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {section !== 'academic' && (
              <>
                <MetaChip variant="beige" mono>
                  Викладачів: {teachers.length}
                </MetaChip>
                <MetaChip variant="neutral" mono>
                  Аудиторій: {classrooms.length}
                </MetaChip>
              </>
            )}
            {academicCalendar && section === 'academic' && (
              <MetaChip variant="amber" mono>
                Сесія: {academicCalendar.sessionSummary.completedSessionItems}/{academicCalendar.sessionSummary.totalSessionItems}
              </MetaChip>
            )}
          </div>
          <h2 data-seasonal-directory-title="true" className="mt-1.5 font-serif text-2xl font-medium tracking-[-0.015em] text-ink sm:text-[26px]">
            Довідник
          </h2>
          <EditorialUnderline width={80} className="mt-1.5" />
        </div>

        <SegmentedControl<DirectorySection>
          layoutId="directory-section-switch"
          ariaLabel="Розділ довідника"
          size="sm"
          value={section}
          onChange={handleSectionChange}
          options={options}
        />
      </div>

      {/* Active Directory Section */}
      <PageTransition pageKey={section} direction={direction}>
        {section === 'teachers' ? (
          <TeachersList
            teachers={teachers}
            schedule={schedule}
            classroomsMap={classroomsMap}
          />
        ) : section === 'classrooms' ? (
          <ClassroomsList
            classrooms={classrooms}
            schedule={schedule}
            teachersMap={teachersMap}
          />
        ) : academicCalendar ? (
          <AcademicCalendarDirectory
            calendar={academicCalendar}
            profile={academicProfile}
            todayIso={todayIso}
          />
        ) : null}
      </PageTransition>
    </div>
  );
};
