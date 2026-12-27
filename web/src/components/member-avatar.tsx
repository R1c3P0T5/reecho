import { PictureAvatar } from "@/components/picture-avatar"
import { usePicture } from "@/pictures"

type Props = { userId: string; name: string; className?: string }

export function MemberAvatar(props: Props) {
  return <PictureAvatar {...props} picture={usePicture(props.userId)} />
}
