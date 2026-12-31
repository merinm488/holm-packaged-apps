import { useEffect, useId, useState, useSyncExternalStore } from 'react';
import { AppBar, Avatar, Button, IconButton, Menu, MenuItem, Stack, Toolbar, Typography } from '@mui/material';
import AccountCircleOutlined from '@mui/icons-material/AccountCircleOutlined';
import DarkMode from '@mui/icons-material/DarkMode';
import LightMode from '@mui/icons-material/LightMode';
import Contrast from '@mui/icons-material/Contrast';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@mui/material/styles';
import logo from '../src/assets/logo.png';
import logoWhite from '../src/assets/logo-white.png';
import { refresh, sameOrigin, signOut, snapshot, startSession, subscribe } from './session.mjs';

const languages = { en: 'English', de: 'Deutsch', es: 'Español', fr: 'Français',
  pt: 'Português', ja: '日本語', hi: 'हिंदी', nl: 'Nederlands', ru: 'Русский', uk: 'Українська', zh: '中文' };
const modeIcons = { dark: DarkMode, light: LightMode, system: Contrast };

function AccountMenu() {
  const [anchor, setAnchor] = useState(null);
  const { session, error, signingOut } = useSyncExternalStore(subscribe, snapshot);
  const buttonId = useId(), menuId = useId();
  const { pathname, search } = useLocation();
  const member = session?.member;
  const picture = sameOrigin(member?.picture);
  const loginURL = sameOrigin(session?.loginURL);
  useEffect(startSession, []);
  useEffect(refresh, [pathname, search]);
  return <>
    <IconButton id={buttonId} aria-label="Holm account" aria-haspopup="menu"
      aria-expanded={Boolean(anchor)} aria-controls={anchor ? menuId : undefined}
      onClick={(event) => { refresh(); setAnchor(event.currentTarget); }}>
      {picture ? <Avatar src={picture} alt="" sx={{ width: 25, height: 25 }}><AccountCircleOutlined /></Avatar> : <AccountCircleOutlined />}
    </IconButton>
    <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}
      MenuListProps={{ id: menuId, 'aria-labelledby': buttonId }}>
      {member && <MenuItem disabled>{member.name || 'Signed in'}</MenuItem>}
      {!session && <MenuItem disabled>{error || 'Checking sign-in…'}</MenuItem>}
      {session && error && <MenuItem disabled>{error}</MenuItem>}
      {!member && loginURL && <MenuItem component="a" href={loginURL}>Sign in</MenuItem>}
      {member && <MenuItem disabled={signingOut} onClick={signOut}>{signingOut ? 'Signing out…' : 'Sign out'}</MenuItem>}
    </Menu>
  </>;
}

export default function Navbar({ mode, onChangeMode }) {
  const { i18n } = useTranslation();
  const theme = useTheme();
  const ModeIcon = modeIcons[mode] ?? Contrast;
  return <AppBar component="header" position="static" sx={{ background: 'transparent', boxShadow: 'none', color: 'text.primary', pt: 2 }}>
    <Toolbar sx={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mx: { md: '50px', lg: '150px' } }}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Link to="/" aria-label="OmniTools home">
          <img alt="OmniTools" src={theme.palette.mode === 'light' ? logo : logoWhite}
            style={{ width: 'clamp(110px, 20vw, 200px)' }} />
        </Link>
        <Typography component="span" variant="caption" sx={{ display: { xs: 'none', md: 'inline' }, whiteSpace: 'nowrap' }}>
          v{__APP_VERSION__} (<a href={`https://github.com/iib0011/omni-tools/tree/${__COMMIT_HASH__}`}
            target="_blank" rel="noopener noreferrer" style={{ color: 'inherit' }}>{__COMMIT_HASH__}</a>)
        </Typography>
      </Stack>
      <Stack direction="row" spacing={{ xs: 0, sm: 1 }} alignItems="center">
        <select aria-label="Language" value={i18n.language} style={{ color: 'inherit', background: 'transparent' }}
          onChange={(event) => {
            const language = event.target.value;
            localStorage.setItem('lang', language);
            void i18n.changeLanguage(language);
          }}>
          {Object.entries(languages).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
        <IconButton aria-label={`Change theme (${mode})`} color="inherit" onClick={onChangeMode}><ModeIcon /></IconButton>
        <AccountMenu />
      </Stack>
    </Toolbar>
  </AppBar>;
}
