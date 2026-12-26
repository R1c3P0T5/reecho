import { maxAnnouncementBytes, maxAnnouncementTitleLength } from "@/api"

export const announcementsEn = {
  title: "Announcements",
  add: "Add announcement",
  edit: "Edit announcement",
  titleField: "Title",
  titleLabel: "Title (optional)",
  text: "Announcement",
  missing: "Enter the text of the announcement.",
  none: "No announcements.",
  challenges: "Challenges",
  challengesHint:
    "Challenges mentioned in the announcement are linked automatically.",
  noSuchChallenge: "No challenge matches.",
  unlink: (challenge: string) => `Unlink ${challenge}`,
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
    challenge_not_found: "One of the challenges no longer exists.",
  },
}
