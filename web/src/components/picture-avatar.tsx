import { cn } from "cn"

import { pictureAddress } from "@/api"
import { avatarClass } from "@/avatar"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { initialOf } from "@/initial"

type Props = {
  userId: string
  name: string
  /** The hash of the picture, without one the initial stands for the user. */
  picture: string | null | undefined
  className?: string
}

/**
 * A circle with the picture or the initial of a user. The name stands beside it, so screen readers skip it.
 * The fill stays behind a transparent picture, so that a dark and a light one can both be seen.
 */
export function PictureAvatar({ userId, name, picture, className }: Props) {
  return (
    <Avatar
      aria-hidden="true"
      className={cn(
        avatarClass(userId),
        "rounded-full font-medium text-[10px] leading-none after:hidden",
        className
      )}
    >
      {picture && <AvatarImage src={pictureAddress(userId, picture)} alt="" />}
      <AvatarFallback className="bg-transparent text-[length:inherit] text-inherit">
        {initialOf(name)}
      </AvatarFallback>
    </Avatar>
  )
}
