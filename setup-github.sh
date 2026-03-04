#!/bin/bash

# GitHub Repository Setup Script for Tamzin's Notion Bridge Plugin
# Instructions:
# 1. Create the repository manually on GitHub with name "tamzin-obsidian-notion-bridge"
# 2. Run this script to push the code

echo "Setting up GitHub repository for Tamzin's Notion Bridge Plugin..."

# Replace with your actual GitHub username
GITHUB_USERNAME="yourusername"
REPO_NAME="tamzin-obsidian-notion-bridge"
REPO_URL="https://github.com/${GITHUB_USERNAME}/${REPO_NAME}.git"

echo "Repository URL: ${REPO_URL}"
echo "Please make sure you've created the repository on GitHub first."
echo "Press Enter to continue or Ctrl+C to cancel..."
read

# Check if git remote exists
if git remote -v | grep -q origin; then
    echo "Removing existing remote..."
    git remote remove origin
fi

# Add GitHub remote
echo "Adding GitHub remote..."
git remote add origin ${REPO_URL}

# Set branch to track main
echo "Setting up branch tracking..."
git branch -M main
git push -u origin main

echo "✅ Repository setup complete!"
echo "Your plugin is now available at: https://github.com/${GITHUB_USERNAME}/${REPO_NAME}"
echo ""
echo "Next steps:"
echo "1. Add a LICENSE file (MIT recommended)"
echo "2. Add a .github directory with ISSUE_TEMPLATE.md"
echo "3. Create a GitHub Pages site for documentation"
echo "4. Set up GitHub Actions for CI/CD"