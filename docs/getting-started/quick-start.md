# First run on Linux

These steps cover the development branch. The published Alpha 1 build predates the field editor and external launcher. Use an ordinary Linux account, a disposable profile and a verified build.

## Edit a practice form

1. Open the [public Selenium form](https://www.selenium.dev/selenium/web/web-form.html) in a normal tab.
2. Toggle the workspace beside the address bar. Select **Scripts → Field script → Find fields**.
3. Choose **fill · Text input**, type Hello Bowl between the empty quotes and check the origin. Select **Run**. The input should show Hello Bowl. Do not submit.
4. Follow the [five-action walkthrough](../field-scripts.md) to try checkboxes, a dropdown and cleanup.

The field editor runs the displayed actions on this document. Use synthetic values. Page events can transmit edits immediately. Reloading or switching documents invalidates old references.

## Run a Python or Node file

Follow [the public site exercise](../authorized-testing.md) for the Project panel, Output and Linux commands. The system terminal runs outside Bowl. Project programs have your account’s file and network privileges. Review source before trusting a folder.

See [workflow editing](../user-guide/workflows.md) and [automation limits](../user-guide/automation.md).
