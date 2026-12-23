# Christmas barbecue RSVP site

A one-page website where guests say whether they're coming and pick what they'll bring
(one item or several).
Each item shows how many people are already bringing it, so guests can spread themselves out.
Nothing is blocked: anyone can still pick any item.
Answers are saved in a Google Sheet that you own.

```
site/index.html          the website (this folder goes to Netlify)
google-script/Code.gs    the script that saves answers in your Google Sheet
```

## Set it up (about 10 minutes)

### 1. Create the Google Sheet

1. Go to https://sheets.new and name the sheet "Barbecue RSVP".
2. In the menu, open **Extensions > Apps Script**.
3. Delete whatever code is there, paste in everything from `google-script/Code.gs`, and save.
4. In the function dropdown at the top choose **setup**, then press **Run**.
5. Google asks for permission the first time. Choose your account, then
   **Advanced > Go to (project name)** and **Allow**. The warning appears because the
   script is your own and not reviewed by Google.

Your sheet now has two tabs: **Items** and **Responses**.

### 2. Publish the script

1. In Apps Script press **Deploy > New deployment**.
2. Next to "Select type" press the gear and choose **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**.
4. Press **Deploy** and copy the **Web app URL**. It ends in `/exec`.

### 3. Connect the website

Open `site/index.html` in a text editor. Near the bottom, replace
`PASTE_YOUR_GOOGLE_SCRIPT_URL_HERE` with the URL you copied. Keep the quotes.

The date, time, venue and reply-by line are right below it if you need to change them.

### 4. Put it online

1. Go to https://app.netlify.com/drop and sign in (free).
2. Drag the **site** folder onto the page.
3. Netlify gives you a link. You can rename it under **Site configuration > Change site name**.

### 5. Test before you share

1. Open the link on your phone and send an answer.
2. Check that it appears in the **Responses** tab.
3. Delete that test row, then share the link.

## Running it

- **Change the items:** add, rename or delete rows in the **Items** tab. The site picks it
  up straight away.
- **See who's coming:** the **Responses** tab has one row per guest. When someone picks
  several items they share one cell, separated by semicolons. Don't use a semicolon in an
  item's name.
- **Presentations:** the **Presentation** column shows who offered to give a fun talk and
  their topic, if they gave one.
- **A guest changes their mind:** they send the form again with the same name.
  The new answer replaces the old one.
- **Remove an answer:** delete its row in **Responses**.
- **Changed `Code.gs`?** Go to **Deploy > Manage deployments**, edit the deployment and
  choose **New version**, or the old code keeps running.

## Good to know

- Before step 3 the page runs in preview mode with sample items and saves nothing.
- Guests never see each other's names, only how many people are bringing each item.
- Anyone with the link can answer, so share it only with your guests.
