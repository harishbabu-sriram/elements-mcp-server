#!/usr/bin/env node

/**
 * Debug script to test GitHub API access
 */

import { Octokit } from '@octokit/rest';
import dotenv from 'dotenv';

dotenv.config();

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const REPO_OWNER = process.env.ELEMENT_REPO_OWNER || 'bayer-int';
const REPO_NAME = process.env.ELEMENT_REPO_NAME || 'element-fusion';
const REPO_BRANCH = process.env.ELEMENT_REPO_BRANCH || 'main';

console.log('🔍 GitHub API Debug\n');
console.log('Configuration:');
console.log(`  Token: ${GITHUB_TOKEN ? GITHUB_TOKEN.substring(0, 10) + '...' : 'NOT SET'}`);
console.log(`  Repo: ${REPO_OWNER}/${REPO_NAME}`);
console.log(`  Branch: ${REPO_BRANCH}\n`);

const octokit = new Octokit({ auth: GITHUB_TOKEN });

async function testGitHubAccess() {
  try {
    // Test 1: Check if repo exists and we have access
    console.log('1️⃣  Testing repository access...');
    const repo = await octokit.repos.get({
      owner: REPO_OWNER,
      repo: REPO_NAME,
    });
    console.log(`✅ Repository found: ${repo.data.full_name}`);
    console.log(`   Private: ${repo.data.private}`);
    console.log(`   Default branch: ${repo.data.default_branch}\n`);

    // Test 2: List root directory
    console.log('2️⃣  Testing directory listing...');
    const contents = await octokit.repos.getContent({
      owner: REPO_OWNER,
      repo: REPO_NAME,
      path: '',
      ref: REPO_BRANCH,
    });
    console.log(`✅ Root directory has ${Array.isArray(contents.data) ? contents.data.length : 1} items`);
    if (Array.isArray(contents.data)) {
      const dirs = contents.data.filter(item => item.type === 'dir').map(item => item.name);
      console.log(`   Directories: ${dirs.join(', ')}\n`);
    }

    // Test 3: Check common component paths
    console.log('3️⃣  Checking common component directories...');
    const pathsToCheck = ['src/components', 'components', 'src'];
    
    for (const path of pathsToCheck) {
      try {
        const result = await octokit.repos.getContent({
          owner: REPO_OWNER,
          repo: REPO_NAME,
          path,
          ref: REPO_BRANCH,
        });
        if (Array.isArray(result.data)) {
          console.log(`✅ Found: ${path}/ (${result.data.length} items)`);
          const samples = result.data.slice(0, 5).map(item => `${item.name}${item.type === 'dir' ? '/' : ''}`);
          console.log(`   Sample: ${samples.join(', ')}`);
        } else {
          console.log(`✅ Found: ${path} (file)`);
        }
      } catch (error) {
        if (error.status === 404) {
          console.log(`❌ Not found: ${path}/`);
        } else {
          console.log(`⚠️  Error checking ${path}: ${error.message}`);
        }
      }
    }
    console.log();

    // Test 4: Try to find a Button component
    console.log('4️⃣  Searching for Button component...');
    const buttonPaths = [
      'src/components/Button.tsx',
      'src/components/Button/index.tsx',
      'components/Button.tsx',
      'components/Button/index.tsx',
    ];

    for (const path of buttonPaths) {
      try {
        const file = await octokit.repos.getContent({
          owner: REPO_OWNER,
          repo: REPO_NAME,
          path,
          ref: REPO_BRANCH,
        });
        if ('content' in file.data) {
          console.log(`✅ FOUND: ${path}`);
          console.log(`   Size: ${file.data.size} bytes`);
          const content = Buffer.from(file.data.content, 'base64').toString('utf-8');
          console.log(`   First 100 chars: ${content.substring(0, 100)}...\n`);
          return; // Found it!
        }
      } catch (error) {
        if (error.status === 404) {
          console.log(`❌ Not found: ${path}`);
        } else {
          console.log(`⚠️  Error: ${path} - ${error.message}`);
        }
      }
    }

    console.log('\n⚠️  Button component not found in common locations');
    console.log('   Suggestion: Use GitHub code search or check the actual repo structure\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.status === 401) {
      console.error('   → Authentication failed. Check your GITHUB_TOKEN');
    } else if (error.status === 404) {
      console.error('   → Repository not found or no access');
    } else if (error.status === 403) {
      console.error('   → Rate limit exceeded or insufficient permissions');
    }
    console.error(`   Status: ${error.status}`);
  }
}

testGitHubAccess();
