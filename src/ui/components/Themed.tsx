import type { ComponentChildren, CSSProperties } from 'preact';
import { deriveTheme, themeStyle } from '../../logic/color';
import type { UserProfile } from '../../types';
import { Decor } from '../ambientes/Decor';

/** Raíz con la personalización de un usuario: acento derivado, ambiente, fondo y letra de títulos. */
export function Themed({ profile, children, class: cls, decor = true, scroll = true }: {
  profile: UserProfile;
  children: ComponentChildren;
  class?: string;
  decor?: boolean;
  scroll?: boolean;
}) {
  const style: CSSProperties = themeStyle(deriveTheme(profile.accent)) as CSSProperties;
  if (profile.background === 'imagen' && profile.backgroundImage) {
    (style as Record<string, string>)['--bg-image'] = `url("${profile.backgroundImage.replace(/"/g, '%22')}")`;
  }
  return (
    <div
      class={`themed ${scroll ? 'themed--scroll' : ''} ${cls ?? ''}`}
      data-ambiente={profile.ambiente}
      data-bg={profile.background}
      data-font={profile.titleFont}
      style={style}
    >
      {decor && <Decor ambiente={profile.ambiente} />}
      {children}
    </div>
  );
}

export function themeVars(profile: UserProfile): CSSProperties {
  return themeStyle(deriveTheme(profile.accent)) as CSSProperties;
}
