import { authUser, dataReady, homeProfile, me, membership, partner, shownProfile, viewing } from './state/store';
import { route, tabOf } from './state/router';
import { BottomNav, FlipCard, PixelDialogView, Toast } from './ui/components/Shell';
import { Themed, themeVars } from './ui/components/Themed';
import { GiftSheet } from './ui/components/GiftSheet';
import { WishSheet } from './ui/components/WishSheet';
import { Lightbox } from './ui/components/Lightbox';
import { PackSheet } from './ui/components/PackSheets';
import { Login, NotAllowed, Offline, Splash } from './ui/screens/Login';
import { BoardMine } from './ui/screens/BoardMine';
import { BoardPartner } from './ui/screens/BoardPartner';
import { FichaView } from './ui/screens/Ficha';
import { Form } from './ui/screens/Form';
import { History } from './ui/screens/History';
import { Settings } from './ui/screens/Settings';
import { Personalize } from './ui/screens/Personalize';
import { Occasions } from './ui/screens/Occasions';

function Screen() {
  const r = route.value;
  const tab = tabOf(r);
  const flipped = viewing.value === 'partner';
  switch (tab) {
    case 'nuevo':
    case 'editar':
      return <Form key={r.path} />;
    case 'ficha':
      return (
        <FlipCard
          flipped={flipped}
          front={<Themed profile={me.value}><FichaView profile={me.value} editable /></Themed>}
          back={<Themed profile={partner.value}><FichaView profile={partner.value} editable={false} /></Themed>}
        />
      );
    case 'casa':
      return <Themed profile={homeProfile} class="themed--casa"><BoardMine home /></Themed>;
    case 'historico':
      return <History />;
    case 'ajustes':
      if (r.segments[1] === 'personalizar') return <Personalize />;
      if (r.segments[1] === 'ocasiones') return <Occasions />;
      return <Settings />;
    default:
      return (
        <FlipCard
          flipped={flipped}
          front={<Themed profile={me.value}><BoardMine /></Themed>}
          back={<Themed profile={partner.value}><BoardPartner /></Themed>}
        />
      );
  }
}

export function App() {
  const m = membership.value;
  if (authUser.value === undefined || (authUser.value && m === 'loading')) return <div class="app"><Splash /></div>;
  if (!authUser.value || m === 'signedOut') return <div class="app"><Login /></div>;
  if (m === 'denied') return <div class="app"><NotAllowed /></div>;
  if (m === 'error') return <div class="app"><Offline /></div>;

  const tab = tabOf(route.value);
  const isForm = tab === 'nuevo' || tab === 'editar';
  // La barra inferior toma el color de quien se está viendo en Tablero/Ficha.
  const navTheme = shownProfile.value;

  return (
    <div class="app" style={themeVars(me.value)}>
      <div class="app-body">{dataReady.value ? <Screen /> : <Splash />}</div>
      {!isForm && (
        <div style={themeVars(navTheme)}>
          <BottomNav />
        </div>
      )}
      <WishSheet />
      <PackSheet />
      <GiftSheet />
      <Lightbox />
      <Toast />
      <PixelDialogView />
    </div>
  );
}
