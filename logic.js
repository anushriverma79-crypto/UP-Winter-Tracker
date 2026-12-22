const SHEET_ID = "1UkLex-MHcut8SfOZrR_vA9vEyYd0eALnP_dvn6AAbb0";

    const buildSheetUrl = (tabName) => [
      "https:/",
      "docs." + "google.com",
      "spreadsheets",
      "d",
      SHEET_ID,
      "gviz",
      `tq?tqx=out:csv&sheet=${encodeURIComponent(tabName)}&t=${Date.now()}`
    ].join("/");

    // Coordinates for all 16 UP districts
    const coords = {
      lucknow: { lat: 26.85, lon: 80.95 },
      kanpur: { lat: 26.45, lon: 80.33 },
      prayagraj: { lat: 25.43, lon: 81.84 },
      varanasi: { lat: 25.32, lon: 82.97 },
      agra: { lat: 27.18, lon: 78.01 },
      meerut: { lat: 28.98, lon: 77.71 },
      ghaziabad: { lat: 28.67, lon: 77.45 },
      noida: { lat: 28.54, lon: 77.39 },
      gorakhpur: { lat: 26.76, lon: 83.37 },
      bareilly: { lat: 28.36, lon: 79.43 },
      sitapur: { lat: 27.56, lon: 80.68 },
      lakhimpur: { lat: 27.94, lon: 80.78 },
      ayodhya: { lat: 26.79, lon: 82.20 },
      jhansi: { lat: 25.45, lon: 78.57 },
      aligarh: { lat: 27.88, lon: 78.08 },
      moradabad: { lat: 28.84, lon: 78.78 }
    };

    async function fetchLiveWeather(district) {
      try {
        const { lat, lon } = coords[district];
        const url = [
          "https:/",
          "api." + "open-meteo.com",
          "v1",
          `forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,visibility`
        ].join("/");

        const res = await fetch(url);
        if (!res.ok) throw new Error("Weather HTTP " + res.status);
        const data = await res.json();

        const temp = Math.round(data.current.temperature_2m);
        const visKm = (data.current.visibility / 1000).toFixed(1);
        const level = visKm < 0.5 ? "red" : visKm < 2 ? "amber" : "green";

        return {
          title: "Live Temp & Visibility",
          status: `${temp}°C · ${visKm} km`,
          level: level,
          note: visKm < 1 ? "Dense fog warning" : "Live Open-Meteo reading"
        };
      } catch (e) {
        return {
          title: "Live Temp & Visibility",
          status: "Unavailable",
          level: "amber",
          note: e.message
        };
      }
    }

    async function fetchCsvTab(tabName) {
      const res = await fetch(buildSheetUrl(tabName));
      if (!res.ok) return [];
      const csvText = await res.text();
      const lines = csvText.trim().split(/\r?\n/).slice(1);
      return lines.filter(line => line.trim() !== "").map(line =>
        line.split(",").map(cell => cell.replace(/^"|"$/g, "").trim())
      );
    }

    async function renderDashboard() {
      const selected = document.getElementById("districtSelect").value;
      const selectedLabel = document.getElementById("districtSelect").options[document.getElementById("districtSelect").selectedIndex].text.toLowerCase();

      const [weatherCard, noticeRows, reportRows] = await Promise.all([
        fetchLiveWeather(selected),
        fetchCsvTab("Notices"),
        fetchCsvTab("Form Responses 1")
      ]);

      // 1. Process Admin Notices & Cards
      const parsedNotices = noticeRows.map(([district, category, status, level, note, time]) => ({
        district: district?.toLowerCase(),
        category,
        status,
        level: level?.toLowerCase() || "amber",
        note,
        time
      }));

      const districtRows = parsedNotices.filter(r => r.district === selected || selectedLabel.includes(r.district));
      const cards = [weatherCard, ...districtRows.filter(r => r.category !== "Notice").map(r => ({
        title: r.category,
        status: r.status,
        level: r.level,
        note: r.note
      }))];

      const notices = districtRows.filter(r => r.category === "Notice");

      document.getElementById("statusGrid").innerHTML = cards.map(c => `
        <div class="card">
          <h3>${c.title}</h3>
          <div class="status">${c.status}</div>
          <span class="badge ${c.level}">${c.note}</span>
        </div>
      `).join("");

      document.getElementById("noticeFeed").innerHTML = notices.length
        ? notices.map(n => `
            <div class="feed-item">
              <div class="time">${n.time} · ${n.note}</div>
              <div>${n.status}</div>
            </div>
          `).join("")
        : `<div class="feed-item">No official notices posted for this district yet.</div>`;

      // 2. Process Community Form Submissions (Timestamp, District, Type, Details)
      const districtReports = reportRows
        .map(([timestamp, district, type, details]) => ({
          timestamp,
          district: district?.toLowerCase() || "",
          type,
          details
        }))
        .filter(r => r.district.includes(selected) || selectedLabel.includes(r.district))
        .reverse()
        .slice(0, 8);

      document.getElementById("communityFeed").innerHTML = districtReports.length
        ? districtReports.map(r => `
            <div class="feed-item">
              <div class="time">${r.timestamp} · ${r.type}</div>
              <div>${r.details}</div>
            </div>
          `).join("")
        : `<div class="feed-item">No citizen reports yet. Tap "+ Report Fog / Delay" above to post one.</div>`;

      document.getElementById("lastUpdated").textContent = `Auto-synced at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }

    renderDashboard();
    setInterval(renderDashboard, 60000);