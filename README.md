# CloudDrive

CloudDrive is a small web app for storing and managing personal files online. A user can create an account, sign in, upload files, search the file list, download files, and delete files.

## Technologies

- HTML, CSS, and JavaScript for the web page
- Supabase Auth for accounts
- Supabase Database for file details
- Supabase Storage for the files

Each uploaded file is kept in a private storage bucket. The database and storage policies restrict access to the signed-in user's own files.

## Run the project

The app is configured to use the Supabase project for this submission. On Windows, double-click `Open CloudDrive.bat`. It starts the local server and opens the app in your browser. Keep the command window open while using CloudDrive; close it to stop the server.

To make a desktop icon, right-click `Open CloudDrive.bat`, choose **Show more options > Create shortcut**, then move the shortcut to your Desktop. If Windows warns you about the batch file, choose **Run** only if this is your own project copy.

You can also start it manually: open PowerShell in this folder, run `py -m http.server 8000`, and visit [http://localhost:8000](http://localhost:8000). If `py` is unavailable, use `python -m http.server 8000`.

Create an account on the sign-up screen, then sign in to try uploading, searching, downloading, and deleting files. Depending on the Supabase email-confirmation setting, you may need to confirm your email before signing in.

## Supabase setup

The current configuration uses the Supabase URL and public publishable key in `script.js`. The database table, private `user-files` bucket, and access policies have already been created for this project.

To use another Supabase project, update `SUPABASE_URL` and `SUPABASE_ANON_KEY` near the top of `script.js`, then create the table, bucket, and policies for that project. Use only the public anon/publishable key in browser code; never put a `service_role` or secret key there. The SQL setup is included below.

```sql
create table public.files (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  size bigint not null check (size >= 0),
  type text not null default 'application/octet-stream',
  storage_path text not null unique,
  uploaded_at timestamptz not null default now()
);

alter table public.files enable row level security;

create policy "Users can read their own file metadata"
  on public.files for select to authenticated using (auth.uid() = user_id);
create policy "Users can add their own file metadata"
  on public.files for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can delete their own file metadata"
  on public.files for delete to authenticated using (auth.uid() = user_id);

insert into storage.buckets (id, name, public, file_size_limit)
values ('user-files', 'user-files', false, 1073741824)
on conflict (id) do update set public = false, file_size_limit = 1073741824;

create policy "Users can read their own objects"
  on storage.objects for select to authenticated
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users can upload objects to their own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'user-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users can delete objects in their own folder"
  on storage.objects for delete to authenticated
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = auth.uid()::text);
```

## Notes

- The app displays the signed-in user's total uploaded size against a 1 GB reference limit.
- Search filters the files currently shown for that account.
- Supabase Free plan quotas apply and may change. Avoid storing the only copy of important files in this student project.
