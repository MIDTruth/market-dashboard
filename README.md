# Market Health Dashboard — Vercel Deployment Guide

## Step 1: Create a GitHub Account (if you don't have one)
1. Go to github.com
2. Click "Sign Up"
3. Use your email, create a username and password

## Step 2: Create a New Repository on GitHub
1. Once logged in, click the "+" icon in the top right
2. Click "New repository"
3. Name it: `market-dashboard`
4. Leave it set to "Public"
5. Click "Create repository"

## Step 3: Upload Your Files to GitHub
1. On the repository page, click "uploading an existing file"
2. Drag and drop ALL the files from this folder into the browser window
   - Make sure to include the `src` folder and its contents
3. Click "Commit changes" at the bottom

## Step 4: Deploy on Vercel
1. Go to vercel.com
2. Click "Sign Up" → choose "Continue with GitHub"
3. Authorize Vercel to access your GitHub
4. Click "Add New Project"
5. Find `market-dashboard` in the list and click "Import"
6. Vercel will auto-detect it's a Vite project — don't change any settings
7. Click "Deploy"
8. Wait about 60 seconds — your app will be live!

## Step 5: Get Your iPhone URL
1. After deployment, Vercel shows you a URL like: `market-dashboard-xyz.vercel.app`
2. Open that URL on your iPhone
3. Tap the Share button (box with arrow) → "Add to Home Screen"
4. It now behaves like an app on your iPhone

## Your API Keys (already in the code)
- FRED: 27591054bb9239d765b145a3835f9d12
- Alpha Vantage: HM230SPF60RSS8WF

## Where to Get Manual Indicator Data Each Week
| Indicator | Source | When |
|-----------|--------|------|
| A-D Line | stockcharts.com (symbol: $NYAD) | Daily |
| McClellan Oscillator | stockcharts.com (symbol: $NYMO) | Daily |
| New Highs / Lows | barchart.com → Market Overview | Daily |
| AAII Bulls/Bears | aaii.com/sentiment → free signup | Every Thursday |
| Hi-Lo Logic Index | stockcharts.com — calculate manually | Weekly |
| % Above 200-DMA | stockcharts.com (symbol: $NYA200R) | Daily |
| Put/Call Ratio | cboe.com/data → Delayed Quotes | Daily |

## Color Key
- 🟢 HEALTHY — indicator is in a normal, supportive range
- 🟡 CAUTION — elevated but not critical; monitor closely  
- 🔴 AT RISK — indicator is in stress territory
- ⬜ NO DATA — enter the value in the Manual Entry section

## To Update the App Later
Make any change in GitHub → Vercel auto-redeploys within 60 seconds.
