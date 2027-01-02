import React from 'react';
import { Avatar, Menu, Tooltip, VisuallyHidden } from '@mantine/core';
import { FiAlertCircle, FiCheck, FiInfo, FiLoader } from 'react-icons/fi';
import styled from 'styled-components';
import { Toolbar as UpstreamToolbar } from './src/features/editor/Toolbar/index';
import { StyledToolElement } from './src/features/editor/Toolbar/styles';
import { useHolmUI } from './holm-ui';

const Frame = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
`;

const AccountSide = styled.div`
  display: flex;
  align-items: center;
  padding: 0 10px 0 2px;
  min-height: 45px;
  background: ${({ theme }) => theme.TOOLBAR_BG};
  border-bottom: 1px solid ${({ theme }) => theme.SILVER_DARK};
`;

const Status = styled.span`
  display: grid;
  place-items: center;
  width: 26px;
  height: 28px;
  margin-right: 2px;
  color: ${({ $kind, theme }) => $kind === 'error' ? 'var(--mantine-color-red-6)' : theme.INTERACTIVE_NORMAL};
`;

const statusIcon = { saved: FiCheck, saving: FiLoader, error: FiAlertCircle, notice: FiInfo };

export function Toolbar() {
  const { account, busy, indicator, openPanel, signIn, signOut } = useHolmUI();
  const Icon = indicator && statusIcon[indicator.kind];
  const member = account?.member;
  return <Frame>
    <UpstreamToolbar />
    <AccountSide>
      {indicator && <Tooltip label={indicator.title ? indicator.title + ' — ' + indicator.text : indicator.text}
        position="bottom-end" withArrow multiline maw={280} events={{ hover: true, focus: true, touch: true }}>
        <Status role="status" aria-live="polite" tabIndex={0} $kind={indicator.kind}>
          <Icon size={16} aria-hidden="true" />
          <VisuallyHidden>{indicator.text}</VisuallyHidden>
        </Status>
      </Tooltip>}
      <Menu shadow="md" position="bottom-end" withArrow>
        <Menu.Target>
          <StyledToolElement type="button" aria-label="Holm account" title={member ? 'Holm account: ' + member.name : 'Holm sign-in'} disabled={!account}>
            <Avatar size={27} name={member?.name} color={member ? 'initials' : 'gray'} />
          </StyledToolElement>
        </Menu.Target>
        <Menu.Dropdown>
          {member ? <>
            <Menu.Label>Signed in as {member.name}</Menu.Label>
            <Menu.Item disabled={busy} onClick={() => openPanel('documents')}>Saved documents</Menu.Item>
            <Menu.Item component="a" href={account.accountURL}>Account settings</Menu.Item>
            <Menu.Item disabled={busy} onClick={signOut}>Sign out</Menu.Item>
          </> : <Menu.Item disabled={busy} onClick={signIn}>Sign in</Menu.Item>}
        </Menu.Dropdown>
      </Menu>
    </AccountSide>
  </Frame>;
}
