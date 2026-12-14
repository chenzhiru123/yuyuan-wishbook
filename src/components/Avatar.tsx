import type { CSSProperties } from "react";
import type { Member } from "../types";
import { avatarLetter } from "../lib/format";

type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

export function Avatar({
  member,
  size = "md",
  showEmoji = true,
  className = "",
  style,
}: {
  member: Member;
  size?: AvatarSize;
  showEmoji?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      className={`avatar avatar--${size} ${className}`}
      style={
        {
          "--avatar-bg": member.soft,
          "--avatar-ink": member.accent,
          ...style,
        } as CSSProperties
      }
      aria-label={member.name}
      title={member.name}
    >
      <span className="avatar__letter">{avatarLetter(member)}</span>
      {showEmoji ? (
        <span className="avatar__emoji" aria-hidden="true">
          {member.emoji}
        </span>
      ) : null}
    </span>
  );
}

export function AvatarPair({
  a,
  b,
  size = "sm",
}: {
  a: Member;
  b: Member;
  size?: AvatarSize;
}) {
  return (
    <span className="avatar-pair">
      <Avatar member={a} size={size} />
      <span className="avatar-pair__heart" aria-hidden="true">
        ♥
      </span>
      <Avatar member={b} size={size} />
    </span>
  );
}
