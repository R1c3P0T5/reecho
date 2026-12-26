import { maxAnnouncementBytes, maxAnnouncementTitleLength } from "@/api"

export const announcementsEn = {
  title: "Announcements",
  add: "Add announcement",
  edit: "Edit announcement",
  editChallenges: "Change challenges",
  titleField: "Title",
  titleLabel: "Title (optional)",
  text: "Announcement",
  missing: "Enter the text of the announcement.",
  none: "No announcements.",
  challenges: "Challenges",
  challengesHint:
    "Challenges mentioned in the announcement are linked automatically.",
  syncedChallengesHint: "After a change here, syncs leave them as they are.",
  noSuchChallenge: "No challenge matches.",
  unlink: (challenge: string) => `Unlink ${challenge}`,
  withdrawn: "Withdrawn",
  truncated: "This text is cut. The whole text is on CTFd.",
  deleted: "This announcement has been deleted.",
  addAsNew: "Add as new announcement",
  deletion: {
    title: "Delete this announcement?",
    consequence: "The announcement is permanently deleted for the whole team.",
  },
  // Keys are server error codes.
  errors: {
    invalid_announcement: `The announcement cannot be empty and can be at most ${maxAnnouncementBytes / 1024} KiB.`,
    invalid_announcement_title: `The title can have at most ${maxAnnouncementTitleLength} characters and no control characters.`,
    announcement_limit_reached:
      "The competition has reached the announcement limit. Delete one first.",
    announcement_managed_by_platform:
      "CTFd manages this announcement, so its text cannot be edited here and it cannot be deleted.",
    challenge_not_found: "One of the challenges no longer exists.",
  },
}
