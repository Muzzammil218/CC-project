# Running CloudDrive

This project is already connected to its Supabase backend. On Windows, double-click `Open CloudDrive.bat` to start the server and open the app in your browser. To add a desktop icon, right-click that file, choose **Show more options > Create shortcut**, and move the shortcut to your Desktop.

Create an account, sign in, and use **New Upload** to add a file. You can search, download, or delete files from the list. Keep the command window open while the app is running; close it to stop the server.

For the Supabase database and security setup, see [README.md](README.md#supabase-setup). The app needs to be served over HTTP; opening `index.html` directly will not work.
