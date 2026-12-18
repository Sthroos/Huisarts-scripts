(function() {
    'use strict';

    // Check if we're on the Berichten page and return the document
    function isOnBerichtenPage() {
        // Check main document
        const mainCheck = document.querySelector('[id*="WerklijstBerichtenView"]');
        if (mainCheck) {
            return document;
        }

        // Check iframe
        const iframe = document.getElementById('panelBackCompatibility-frame');

        if (iframe) {
            try {
                const doc = iframe.contentDocument || iframe.contentWindow.document;
                const iframeCheck = doc ? doc.querySelector('[id*="WerklijstBerichtenView"]') : null;

                if (iframeCheck) {
                    return doc;
                }
            } catch (e) {
                // Cannot access iframe
            }
        }

        return null;
    }

    // Find and check messages to delete
    function selectMessagesToDelete(doc) {
        let selectedCount = 0;
        let rowIndex = 0;        

        // Keep checking rows until we don't find any more
        while (rowIndex < 100) { // Safety limit
            // Get checkbox for this row
            const checkbox = doc.querySelector(`#WerklijstBerichtenView-grid-chkBox-grid-checkbox${rowIndex}`);
            if (!checkbox) {
                // No more rows
                break;
            }

            // Get the row element - find parent tr
            let row = checkbox;
            while (row && row.tagName !== 'TR') {
                row = row.parentElement;
            }

            if (row) {
                // Get all text in the row
                const rowText = row.textContent || row.innerText || '';

                let shouldDelete = false;
                let reason = '';

                // Check for ZorgMail FileTransfer with Vrije tekst
                if (rowText.includes('ZorgMail FileTransfer') && rowText.includes('Vrije tekst')) {
                    shouldDelete = true;
                    reason = 'ZorgMail FileTransfer';
                }

                // Check for Mutatiebericht
                if (rowText.includes('Mutatiebericht')) {
                    shouldDelete = true;
                    reason = 'Mutatiebericht';
                }

                if (shouldDelete && !checkbox.checked) {
                    checkbox.click();
                    selectedCount++;
                }
            }

            rowIndex++;
        }

        return selectedCount;
    }

    // Click the delete button
    function clickDeleteButton(doc) {
        // Verwijderen-knop heeft geen ID; zoeken op tekst i.p.v. GWT-classname (wijzigt per build).
        // Precies één match vereist: bij twijfel niets verwijderen.
        const deleteButtons = Array.from(doc.querySelectorAll('button.gwt-Button'))
            .filter(btn => btn.textContent.trim() === 'Verwijderen');

        if (deleteButtons.length !== 1) {
            alert('Verwijderen-knop niet eenduidig gevonden; er is niets verwijderd.');
            return false;
        }

        deleteButtons[0].click();
        return true;
    }

    // Main function to auto-delete messages
    function autoDeleteMessages() {
        const doc = isOnBerichtenPage();
        if (!doc) {
            return;
        }

        const selectedCount = selectMessagesToDelete(doc);

        if (selectedCount > 0) {
            // Click delete button immediately (Promedico will show its own confirmation)
            setTimeout(() => {
                clickDeleteButton(doc);
            }, 300);
        } else {
            alert('Geen spam berichten gevonden.');
        }
    }

    // Create a visible button
    function createAutoDeleteButton() {
        const doc = isOnBerichtenPage();
        if (!doc) {
            return;
        }

        // Check if button already exists
        if (doc.getElementById('auto-delete-berichten-btn')) {
            return;
        }

        // Actieknoppenbalk via vast ID van de Afdrukken-knop i.p.v. GWT-classnames (wijzigen per build).
        const afdrukkenButton = doc.getElementById('WerklijstBerichtenView-btnAfdrukken');
        if (!afdrukkenButton) {
            return;
        }
        const buttonContainer = afdrukkenButton.parentElement;

        // Create the auto-delete button
        const autoDeleteBtn = doc.createElement('button');
        autoDeleteBtn.id = 'auto-delete-berichten-btn';
        autoDeleteBtn.type = 'button';
        autoDeleteBtn.className = afdrukkenButton.className;
        autoDeleteBtn.textContent = '🗑️ Auto-delete spam';
        autoDeleteBtn.style.cssText = `
            margin-left: 10px;
            background-color: #dc3545 !important;
            color: white !important;
            font-weight: bold !important;
            padding: 5px 10px !important;
            border: 1px solid #c82333 !important;
            cursor: pointer !important;
        `;

        autoDeleteBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            autoDeleteMessages();
        });

        // Append to button container
        buttonContainer.appendChild(autoDeleteBtn);
    }

    // Monitor for page changes
    function monitorPage() {
        const doc = isOnBerichtenPage();
        if (doc && !doc.getElementById('auto-delete-berichten-btn')) {
            createAutoDeleteButton();
        }
    }

    // Initialize
    function init() {
        // Check immediately (multiple times to catch quick page loads)
        monitorPage();
        setTimeout(monitorPage, 100);
        setTimeout(monitorPage, 300);
        setTimeout(monitorPage, 500);
        setTimeout(monitorPage, 1000);

        // Then check every 3 seconds for page changes
        setInterval(monitorPage, 3000);
    }

    // Start
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();