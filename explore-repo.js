#!/usr/bin/env node

import { Octokit } from '@octokit/rest';
import dotenv from 'dotenv';

dotenv.config();

const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });
const REPO_OWNER = 'bayer-int';
const REPO_NAME = 'element-fusion';
const REPO_BRANCH = 'dev'; // Updated to dev

async function exploreStructure() {
  console.log('🔍 Exploring element-fusion repository structure\n');
  
  // Check element-react folder
  const paths = ['element-react', 'element-react/src', 'element-react/src/components'];
  
  for (const path of paths) {
    try {
      const result = await octokit.repos.getContent({
        owner: REPO_OWNER,
        repo: REPO_NAME,
        path,
        ref: REPO_BRANCH,
      });
      
      if (Array.isArray(result.data)) {
        console.log(`\n📁 ${path}/`);
        console.log(`   ${result.data.length} items`);
        const items = result.data.slice(0, 10).map(item => 
          `${item.name}${item.type === 'dir' ? '/' : ''}`
        );
        console.log(`   ${items.join(', ')}${result.data.length > 10 ? ', ...' : ''}`);
      }
    } catch (error) {
      console.log(`❌ ${path} - ${error.message}`);
    }
  }
  
  // Try to find Button component
  console.log('\n\n🔍 Searching for Button component...');
  const buttonPaths = [
    'element-react/src/components/Button',
    'element-react/src/components/Button.tsx',
    'element-react/src/Button',
    'element-react/Button',
    'element-shared/components/Button',
  ];
  
  for (const path of buttonPaths) {
    try {
      const result = await octokit.repos.getContent({
        owner: REPO_OWNER,
        repo: REPO_NAME,
        path,
        ref: REPO_BRANCH,
      });
      
      if (Array.isArray(result.data)) {
        console.log(`\n✅ Found directory: ${path}/`);
        console.log(`   Files: ${result.data.map(f => f.name).join(', ')}`);
      } else if ('content' in result.data) {
        console.log(`\n✅ Found file: ${path}`);
        console.log(`   Size: ${result.data.size} bytes`);
      }
    } catch (error) {
      if (error.status !== 404) {
        console.log(`⚠️  ${path} - ${error.message}`);
      }
    }
  }
}

exploreStructure();
