import React from 'react';
import Giscus from '@giscus/react';
import {useColorMode} from '@docusaurus/theme-common';

export default function Comments() {
  const {colorMode} = useColorMode();

  return (
    <Giscus
      repo="Anankke/sspanel-docs"
      repoId="R_kgDOPGeMMw"
      category="Announcements"
      categoryId="DIC_kwDOPGeMM84CscsL"
      mapping="pathname"
      strict="1"
      reactionsEnabled="1"
      emitMetadata="0"
      inputPosition="top"
      theme={colorMode}
      lang="zh-CN"
      loading="lazy"
    />
  );
}