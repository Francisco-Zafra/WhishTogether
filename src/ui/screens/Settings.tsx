import { signOut } from 'firebase/auth';
import { auth } from '../../firebase';
import { colorName } from '../../logic/color';
import { daysUntil, nextOccasion, upcoming } from '../../logic/occasions';
import { plural } from '../../logic/format';
import { me, occasions, partner } from '../../state/store';
import { back, navigate } from '../../state/router';
import { Avatar, SectionHeader } from '../components/common';
import { Icon, type IconName } from '../components/Icon';
import { AMBIENTES, BACKGROUNDS } from './Personalize';

function MenuLink({ icon, title, sub, to, right }: { icon: IconName; title: string; sub: string; to: string; right?: preact.ComponentChildren }) {
  return (
    <li>
      <a
        href={`#${to}`}
        class="menu-link"
        onClick={(e) => {
          e.preventDefault();
          navigate(to);
        }}
      >
        <span class="menu-ic"><Icon name={icon} size={20} /></span>
        <span class="grow minw0">
          <span class="menu-t">{title}</span>
          <span class="menu-s">{sub}</span>
        </span>
        {right}
        <span class="muted"><Icon name="chevronRight" size={18} /></span>
      </a>
    </li>
  );
}

export function Settings() {
  const p = me.value;
  const next = nextOccasion(occasions.value);
  const d = next ? daysUntil(next.date) : 0;
  const amb = AMBIENTES.find((a) => a.value === p.ambiente)?.label ?? 'Limpio';
  const bg = BACKGROUNDS.find((b) => b.value === p.background)?.label.toLowerCase() ?? 'liso';
  const occSub = next ? `Próxima: ${next.name}, ${d === 0 ? 'hoy' : d === 1 ? 'mañana' : `en ${plural(d, 'día', 'días')}`}` : 'Sin ocasiones próximas';
  return (
    <div class="screen-scroll">
      <header class="hdr hdr--back">
        <button type="button" class="ibtn ibtn--ghost" style={{ width: 44, height: 44 }} aria-label="Volver" onClick={() => back()}>
          <Icon name="chevronLeft" size={22} />
        </button>
        <h1 class="hdr-title">Ajustes</h1>
      </header>
      <main class="settings">
        <ul class="rows">
          <li class="profile-row">
            <Avatar profile={p} size={44} />
            <div>
              <p class="strong big">{p.name}</p>
              <p class="muted small">Has entrado con Google</p>
            </div>
          </li>
        </ul>
        <section class="section">
          <SectionHeader title="Tu tablero" />
          <ul class="rows">
            <MenuLink
              icon="palette"
              title="Personalizar"
              sub={`${amb} · ${colorName(p.accent).toLowerCase()} · fondo ${bg}`}
              to="/ajustes/personalizar"
              right={
                <span class="menu-dots" aria-hidden="true">
                  <span style={{ background: 'var(--bg)' }} />
                  <span style={{ background: p.accent }} />
                </span>
              }
            />
          </ul>
        </section>
        <section class="section">
          <SectionHeader title={`Compartido con ${partner.value.name}`} />
          <ul class="rows">
            <MenuLink
              icon="calendar"
              title="Ocasiones"
              sub={occSub}
              to="/ajustes/ocasiones"
              right={<span class="muted strong small">{upcoming(occasions.value).length}</span>}
            />
          </ul>
        </section>
        <ul class="rows">
          <li class="profile-row">
            <button
              type="button"
              class="logout"
              onClick={() => {
                if (confirm('¿Cerrar sesión?')) void signOut(auth);
              }}
            >
              <Icon name="logout" size={18} />
              Cerrar sesión
            </button>
          </li>
        </ul>
      </main>
    </div>
  );
}
