// App.js
import React, { useState } from "react";
import Plot from "react-plotly.js";
import * as XLSX from "xlsx";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import "./App.css";

function App() {
  const [df, setDf] = useState(null);
  const [allDates, setAllDates] = useState(true);
  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(new Date());
  const [selectedGrade, setSelectedGrade] = useState("");
  const [topPerformers, setTopPerformers] = useState([]);

  // Load Excel file
  const loadFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target.result;
      const wb = XLSX.read(bstr, { type: "binary" });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws);
      if (data.length === 0) {
        alert("Empty Excel file.");
        return;
      }

      // Parse dates
      data.forEach((row) => {
        row.IncidentDate = row.IncidentDate
          ? new Date(row.IncidentDate)
          : null;
      });

      setDf(data);

      // Set default grade
      const grades = [...new Set(data.map((r) => r.Grade))];
      setSelectedGrade(grades[0] || "");

      // Set date range
      const dates = data.map((r) => r.IncidentDate).filter(Boolean);
      if (dates.length) {
        const minDate = new Date(Math.min(...dates));
        const maxDate = new Date(Math.max(...dates));
        setStartDate(minDate);
        setEndDate(maxDate);
      }
      alert("File loaded successfully!");
    };
    reader.readAsBinaryString(file);
  };

  // Generate plot data
  const plotGraphData = () => {
    if (!df) return [];

    let filtered = df;
    if (!allDates) {
      filtered = df.filter(
        (r) =>
          r.IncidentDate >= startDate &&
          r.IncidentDate <= endDate
      );
    }

    const behaviors = ["Positive Behavior", "Negative Behavior"];
    filtered = filtered.filter((r) =>
      behaviors.includes(r.BehaviourCategoryName)
    );

    const grades = [...new Set(filtered.map((r) => r.Grade))].sort();

    const gradeCases = {
      "Positive Behavior": [],
      "Negative Behavior": [],
    };

    grades.forEach((grade) => {
      behaviors.forEach((behavior) => {
        const cases = filtered.filter(
          (r) =>
            r.Grade === grade &&
            r.BehaviourCategoryName === behavior
        ).length;
        gradeCases[behavior].push(cases);
      });
    });

    return [
      {
        x: grades,
        y: gradeCases["Positive Behavior"],
        type: "bar",
        name: "Positive Cases",
      },
      {
        x: grades,
        y: gradeCases["Negative Behavior"],
        type: "bar",
        name: "Negative Cases",
      },
    ];
  };

  // Handle bar click
  const handleBarClick = (data) => {
    if (!df || !data.points.length) return;

    const point = data.points[0];
    const grade = point.x;
    const behavior =
      point.data.name === "Positive Cases"
        ? "Positive Behavior"
        : "Negative Behavior";

    const filtered = df.filter(
      (r) => r.Grade === grade && r.BehaviourCategoryName === behavior
    );

    if (!filtered.length) {
      alert(`No ${behavior} cases for Grade ${grade}`);
      return;
    }

    // Top 3 SubBehaviour
    const topCases = {};
    filtered.forEach((r) => {
      topCases[r.SubBehaviourName] =
        (topCases[r.SubBehaviourName] || 0) + 1;
    });

    const sortedTop = Object.entries(topCases)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    let text = `Top 3 Most Repeated Cases in Grade ${grade} (${behavior}):\n\n`;
    sortedTop.forEach(([caseName, count]) => {
      text += `${caseName} (${count} cases)\n`;
    });

    alert(text);
  };

  // Show top performers
  const showTopPerformers = () => {
    if (!df) return;
    if (!selectedGrade) return alert("Select a grade");

    let filtered = df.filter((r) => r.Grade === selectedGrade);
    if (!allDates) {
      filtered = filtered.filter(
        (r) =>
          r.IncidentDate >= startDate &&
          r.IncidentDate <= endDate
      );
    }

    if (!filtered.length) {
      alert("No records found for selected grade/date range.");
      setTopPerformers([]);
      return;
    }

    const studentTotals = {};

    filtered.forEach((r) => {
      const key = `${r.StudentName}-${r.BehaviourCategoryName}-${r.Section}`;
      studentTotals[key] = (studentTotals[key] || 0) + Math.abs(r.StudentPoints || 0);
    });

    const performers = Object.entries(studentTotals).map(([key, points]) => {
      const [StudentName, BehaviourCategoryName, Section] = key.split("-");
      return { StudentName, BehaviourCategoryName, Section, StudentPoints: points };
    });

    const sortedPerformers = performers
      .sort((a, b) => b.StudentPoints - a.StudentPoints)
      .slice(0, 10);

    setTopPerformers(sortedPerformers);
  };

  return (
    <div className="app">
      <h1>📊 Behaviour Comparison & Top Performers</h1>

      <div className="right-panel">
        <input
          type="file"
          onChange={loadFile}
          accept=".xls,.xlsx"
        />

        <label>
          <input
            type="checkbox"
            checked={allDates}
            onChange={(e) => setAllDates(e.target.checked)}
          />
          Show All Dates (Ignore Date Range)
        </label>

        {!allDates && (
          <div style={{ display: "flex", gap: "10px", marginBottom: "10px" }}>
            <DatePicker
              selected={startDate}
              onChange={(date) => setStartDate(date)}
              dateFormat="dd/MM/yyyy"
            />
            <DatePicker
              selected={endDate}
              onChange={(date) => setEndDate(date)}
              dateFormat="dd/MM/yyyy"
            />
          </div>
        )}

        <select
          value={selectedGrade}
          onChange={(e) => setSelectedGrade(e.target.value)}
        >
          {[...new Set(df?.map((r) => r.Grade))].map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>

        <button onClick={showTopPerformers}>Show Top 5 Performers</button>
      </div>

      {df && (
        <div className="plot-container">
          <Plot
            data={plotGraphData()}
            layout={{
              barmode: "group",
              title: "Positive vs Negative Behaviour Cases by Grade",
              xaxis: { title: "Grade" },
              yaxis: { title: "Total Cases" },
            }}
            style={{ width: "100%", height: "500px" }}
            onClick={handleBarClick}
          />
        </div>
      )}

      {topPerformers.length > 0 && (
        <>
          <h2>🏆 Top Performers</h2>
          <table>
            <thead>
              <tr>
                <th>Student Name</th>
                <th>Behaviour Type</th>
                <th>Section</th>
                <th>Points</th>
              </tr>
            </thead>
            <tbody>
              {topPerformers.map((s, i) => (
                <tr key={i}>
                  <td>{s.StudentName}</td>
                  <td>{s.BehaviourCategoryName}</td>
                  <td>{s.Section}</td>
                  <td>{s.StudentPoints}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

export default App;
