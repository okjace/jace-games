# Cloudflare R2 for Gameworks game files

Game files (up to 250 GB per version) go to Cloudflare R2. R2 charges $0.015 per GB stored each month, and downloads are free. Small pictures and videos already go to the Vercel Blob store `jace-games-media`.

1. **Make the bucket.** In the Cloudflare dashboard go to R2 → Create bucket. Name it `jace-games-files`.
2. **Make it public.** In the bucket's Settings, under Public access, either connect a custom domain such as `files.jace.company`, or turn on the r2.dev address. A custom domain is better, because r2.dev is rate limited.
3. **Set CORS.** In the bucket's Settings → CORS policy, paste:
   ```json
   [
     {
       "AllowedOrigins": ["https://gameworks.jace.company"],
       "AllowedMethods": ["PUT", "GET", "HEAD"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
   The `ETag` header is required: big uploads can't finish without it.
4. **Make an API token.** Go to R2 → Manage API tokens → Create API token. Give it Object Read & Write, for this bucket only.
5. **Add the settings.** In the `jace-games` project on Vercel, go to Settings → Environment Variables and add these for Production:
   - `R2_ACCESS_KEY_ID`: from the token.
   - `R2_SECRET_ACCESS_KEY`: from the token.
   - `CLOUDFLARE_ACCOUNT_ID`: from the R2 overview page.
   - `R2_BUCKET` = `jace-games-files`
   - `R2_PUBLIC_URL`: the public address from step 2, for example `https://files.jace.company`.
   - Optional: `R2_LIMIT_GB`. This is the site-wide cap and defaults to 1000, which is about $15 a month.
6. **Redeploy** the site so it picks up the new settings.
