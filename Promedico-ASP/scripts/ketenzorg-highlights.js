(function() {
    'use strict';

    // Functie om de leeftijd te vinden
    function getPatientAge() {
        let el = document.getElementById('PanelPatientDossierBarCore-lblPatientPersonalInfo');
        if (!el && window.parent && window.parent.document) {
            try {
                el = window.parent.document.getElementById('PanelPatientDossierBarCore-lblPatientPersonalInfo');
            } catch (e) { return null; }
        }
        if (el) {
            const match = el.innerText.match(/\((\d{1,3})\)/);
            if (match && match[1]) {
                return parseInt(match[1], 10);
            }
        }
        return null;
    }

    const KLEUR_VEREIST = 'red';
    const KLEUR_ALTERNATIEF = 'rgb(217, 119, 6)';  // oranje: telt mee als alternatief

    // Configuratie van de regels
    // LET OP: volgorde is relevant. Per cel geldt de EERSTE match; specifiekere
    // zoektermen (streefwaarde, thuismeting) moeten dus boven de algemene staan.
    const targets = [
        {
            // Streefwaarde is geen verplichte meting: blokkeert alleen de algemene regel, cel blijft ongewijzigd
            search: "systolische bloeddruk streefwaarde",
            type: "skip"
        },
        {
            // Eén bloeddruk is vereist: praktijk- of thuismeting. Thuismeting is dus een alternatief (oranje).
            search: "systolische bloeddruk (thuismeting)",
            newText: "Systolische bloeddruk (thuismeting) (telt ook mee)",
            type: "always",
            kleur: KLEUR_ALTERNATIEF
        },
        {
            search: "diastolische bloeddruk (thuismeting)",
            newText: "Diastolische bloeddruk (thuismeting) (telt ook mee)",
            type: "always",
            kleur: KLEUR_ALTERNATIEF
        },
        {
            search: "systolische bloeddruk",
            newText: "Systolische bloeddruk (Vereist voor ketenzorg)",
            type: "always"
        },
        {
            search: "lichaamsbeweging vlgs norm gezond bewegn",
            newText: "Lichaamsbeweging (Vereist voor ketenzorg)",
            type: "always"
        },
        {
            search: "diastolische bloeddruk",
            newText: "Diastolische bloeddruk (Vereist voor ketenzorg)",
            type: "always"
        },
        {
            search: "roken (inclusief vapen)",
            newText: "roken (inclusief vapen) (Vereist voor ketenzorg)",
            type: "always"
        },
        {
            search: "aantal ernstige longaanvallen in 12 mnd",
            newText: "aantal ernstige longaanvallen in 12 mnd (Vereist voor ketenzorg)",
            type: "always"
        },
        {
            search: "inhalatietechniek",
            newText: "Inhalatietechniek (Vereist voor ketenzorg)<br>(Inhalatiecheck telt voor variabele beloning 2027; vergeet CCQ of MRC niet)",
            type: "always"
        },
        // COPD variabele beloning 2027: MRC en/of CCQ dit jaar afgenomen (≥70% van de patiënten)
        {
            search: "mate van dyspneu (mrc-schaal)",
            newText: "Mate van dyspneu (MRC-schaal)<br>(MRC of CCQ telt voor variabele beloning 2027)",
            type: "always"
        },
        {
            search: "hoe vaak kortademig in rust (ccq1)",
            newText: "Hoe vaak kortademig in rust (CCQ1)<br>(CCQ of MRC telt voor variabele beloning 2027)",
            type: "always"
        },
        // DM/CVRM variabele beloning 2027: bloeddruk mag ook ambulant of thuis gemeten zijn
        {
            search: "gemiddelde syst. bloeddruk (24-u meting)",
            newText: "gemiddelde syst. bloeddruk (24-u meting) (telt ook mee 2027)",
            type: "always",
            kleur: KLEUR_ALTERNATIEF
        },
        {
            search: "gemiddelde diast.bloeddruk (24-u meting)",
            newText: "gemiddelde diast.bloeddruk (24-u meting) (telt ook mee 2027)",
            type: "always",
            kleur: KLEUR_ALTERNATIEF
        },
        {
            search: "gem.syst. bloeddruk (5-7 dg thuismeting)",
            newText: "gem.syst. bloeddruk (5-7 dg thuismeting) (telt ook mee 2027)",
            type: "always",
            kleur: KLEUR_ALTERNATIEF
        },
        {
            search: "gem.diast.bloeddruk (5-7 dg thuismeting)",
            newText: "gem.diast.bloeddruk (5-7 dg thuismeting) (telt ook mee 2027)",
            type: "always",
            kleur: KLEUR_ALTERNATIEF
        },
        {
            search: "gemid. syst. bloeddruk (30 min.meting)",
            newText: "gemid. syst. bloeddruk (30 min.meting) (telt ook mee 2027)",
            type: "always",
            kleur: KLEUR_ALTERNATIEF
        },
        {
            search: "gemid. diast. bloeddruk (30 min.meting)",
            newText: "gemid. diast. bloeddruk (30 min.meting) (telt ook mee 2027)",
            type: "always",
            kleur: KLEUR_ALTERNATIEF
        },
        {
            // SPECIAAL: Alleen als leeftijd >= 75
            // <br> zorgt voor de nieuwe regel
            search: "aanwijzingen kwetsbaarheid (ouderenzorg)",
            newText: "Aanwijzingen kwetsbaarheid (ouderenzorg)<br>Zet ICPC A49.01 of A05 in episode lijst als patient kwetsbaar is.",
            type: "conditional_age_75"
        }
    ];

    function applyPromedicoStyles() {
        const age = getPatientAge();
        const cells = document.querySelectorAll('td[valign="top"]');

        cells.forEach(cell => {
            const content = cell.innerText.trim();
            if (!content || cell.children.length > 0) return;

            // Eerste match wint: voorkomt dat de algemene regel de specifieke overschrijft
            const contentLower = content.toLowerCase();
            const target = targets.find(t => contentLower.startsWith(t.search.toLowerCase()));
            if (!target || target.type === "skip") return;

            let shouldHighlight = false;

            if (target.type === "always") {
                shouldHighlight = true;
            } else if (target.type === "conditional_age_75") {
                if (age !== null && age >= 75) {
                    shouldHighlight = true;
                } else {
                    return; // Stop als patient jonger is dan 75
                }
            }

            if (shouldHighlight) {
                // 1. Tekst aanpassen (Gebruik innerHTML voor de <br> tag)
                // We checken innerHTML om te voorkomen dat hij blijft refreshen
                if (target.newText && cell.innerHTML !== target.newText) {
                    cell.innerHTML = target.newText;
                }

                // 2. Stijl aanpassen (rood of oranje, dikgedrukt)
                const kleur = target.kleur || KLEUR_VEREIST;
                if (cell.style.color !== kleur) {
                    cell.style.fontWeight = "bold";
                    cell.style.color = kleur;
                }
            }
        });
    }

    // Interval timer
    setInterval(applyPromedicoStyles, 1000);

})();