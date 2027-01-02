import React from 'react';
import { Flex, Menu } from '@mantine/core';
import { CgChevronDown } from 'react-icons/cg';
import { FileMenu as UpstreamFileMenu } from './src/features/editor/Toolbar/FileMenu';
import { StyledToolElement } from './src/features/editor/Toolbar/styles';
import useFile from './src/store/useFile';
import { useModal } from './src/store/useModal';
import { useHolmUI } from './holm-ui';

export function FileMenu() {
  const { account, busy, documentOpen, newLocalDraft, saveFromFile } = useHolmUI();
  const setVisible = useModal(state => state.setVisible);
  if (!account?.member) return <UpstreamFileMenu />;

  function exportFile() {
    const file = useFile.getState();
    const url = URL.createObjectURL(new Blob([file.getContents()], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'jsoncrack.' + file.getFormat();
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <Menu shadow="md" withArrow>
    <Menu.Target>
      <StyledToolElement type="button" title="File">
        <Flex align="center" gap={3}>File <CgChevronDown /></Flex>
      </StyledToolElement>
    </Menu.Target>
    <Menu.Dropdown>
      {documentOpen && <>
        <Menu.Item disabled={busy} onClick={newLocalDraft}>New</Menu.Item>
        <Menu.Divider />
      </>}
      <Menu.Item onClick={() => setVisible('ImportModal', true)}>Import</Menu.Item>
      <Menu.Item onClick={exportFile}>Export</Menu.Item>
      <Menu.Item disabled={busy} onClick={saveFromFile}>Save to Holm</Menu.Item>
    </Menu.Dropdown>
  </Menu>;
}
