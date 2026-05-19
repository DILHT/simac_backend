export type ApplicationProgramType = "music" | "arts_culture";

export type ApplicationStatus =
  | "pending"
  | "under_review"
  | "on_hold"
  | "approved"
  | "rejected";

export type ApplicationGender = "male" | "female";

export type MusicSkillLevel = "beginner" | "intermediate" | "advanced";

export type MusicTrack =
  | "performance"
  | "production"
  | "theory"
  | "composition";

export type OwnInstrumentStatus = "yes" | "no";

export type ArtsCoursePreference = "dance" | "visual_arts" | "textile";

export type ArtsInterest = "perf" | "teach" | "exhibit";

export interface IApplication {
  _id: string;

  programType: ApplicationProgramType;
  status: ApplicationStatus;

  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: Date;
  gender: ApplicationGender;
  city?: string | null;

  primaryInstrument?: string | null;
  skillLevel?: MusicSkillLevel | null;
  ownInstrument?: OwnInstrumentStatus | null;
  preferredTrack?: MusicTrack | null;
  motivation?: string | null;

  coursePreference?: ArtsCoursePreference | null;
  primaryInterest?: ArtsInterest[];
  experience?: string | null;

  reviewNotes?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: Date | null;

  studentUserId?: string | null;
  accountCreatedAt?: Date | null;

  createdAt: Date;
  updatedAt: Date;
}
