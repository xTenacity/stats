let chart;
let csvData = [];
let currentStats = null;

// Custom plugin to draw dynamic stats (equation follows line, then fade-in box)
let animationState = {
    equationX: 0,
    equationY: 0,
    showEquation: false,
    statsBoxOffset: 400, // Start off-screen to the right
    statsBoxOpacity: 0
};

const statsPlugin = {
    id: 'statsPlugin',
    afterDatasetsDraw(chart) {
        if (!currentStats || !document.getElementById('showRegression').checked) return;
        
        const ctx = chart.ctx;
        const chartArea = chart.chartArea;
        
        // Draw equation following the line tip
        if (animationState.showEquation) {
            const equation = currentStats.intercept >= 0 
                ? `y = ${currentStats.slope.toFixed(3)}x + ${currentStats.intercept.toFixed(3)}`
                : `y = ${currentStats.slope.toFixed(3)}x - ${Math.abs(currentStats.intercept).toFixed(3)}`;
            
            ctx.font = 'bold 18px Arial';
            
            // Get pixel coordinates of line tip
            const xPixel = chart.scales.x.getPixelForValue(animationState.equationX);
            const yPixel = chart.scales.y.getPixelForValue(animationState.equationY);
            
            // Measure text to draw box around it
            const textWidth = ctx.measureText(equation).width;
            const textHeight = 16;
            const padding = 8;
            
            // Position equation above and slightly to the right, with smoother bounds
            const textX = Math.min(Math.max(xPixel + 15, chartArea.left), chartArea.right - 180);
            const textY = Math.max(yPixel - 20, chartArea.top + 25);
            
            const boxX = textX - padding;
            const boxY = textY - textHeight;
            const boxWidth = textWidth + padding * 2;
            const boxHeight = textHeight + padding;
            
            // Draw glass-like box around equation
            ctx.fillStyle = 'rgba(240, 248, 255, 0.35)';
            ctx.strokeStyle = 'rgba(200, 220, 255, 0.6)';
            ctx.lineWidth = 2;
            
            ctx.beginPath();
            const radius = 6;
            ctx.moveTo(boxX + radius, boxY);
            ctx.lineTo(boxX + boxWidth - radius, boxY);
            ctx.quadraticCurveTo(boxX + boxWidth, boxY, boxX + boxWidth, boxY + radius);
            ctx.lineTo(boxX + boxWidth, boxY + boxHeight - radius);
            ctx.quadraticCurveTo(boxX + boxWidth, boxY + boxHeight, boxX + boxWidth - radius, boxY + boxHeight);
            ctx.lineTo(boxX + radius, boxY + boxHeight);
            ctx.quadraticCurveTo(boxX, boxY + boxHeight, boxX, boxY + boxHeight - radius);
            ctx.lineTo(boxX, boxY + radius);
            ctx.quadraticCurveTo(boxX, boxY, boxX + radius, boxY);
            ctx.closePath();
            
            ctx.fill();
            ctx.stroke();
            
            // Draw equation text
            ctx.fillStyle = 'rgba(75, 192, 192, 0.9)';
            ctx.fillText(equation, textX, textY);
        }
        
        // Draw glass-like stats box with fade-in and slide animation
        if (animationState.statsBoxOpacity > 0) {
            // Calculate box dimensions based on text
            ctx.font = '14px "Courier New", monospace';
            
            const boxLines = [
                currentStats.intercept >= 0 
                    ? `y = ${currentStats.slope.toFixed(3)}x + ${currentStats.intercept.toFixed(3)}`
                    : `y = ${currentStats.slope.toFixed(3)}x - ${Math.abs(currentStats.intercept).toFixed(3)}`,
                `Slope: ${currentStats.slope.toFixed(3)}`,
                `Y-Int: ${currentStats.intercept.toFixed(3)}`,
                `R²: ${currentStats.r2.toFixed(4)}`
            ];
            
            let maxWidth = ctx.measureText('Regression').width;
            boxLines.forEach(line => {
                const width = ctx.measureText(line).width;
                maxWidth = Math.max(maxWidth, width);
            });
            
            const boxWidth = maxWidth + 24; // 12px padding on each side
            const boxHeight = 110;
            const boxX = chartArea.right - boxWidth + animationState.statsBoxOffset;
            const boxY = chartArea.bottom - boxHeight - 15;
            
            ctx.globalAlpha = animationState.statsBoxOpacity;
            
            // Glass-like background with stronger effect
            ctx.fillStyle = 'rgba(240, 248, 255, 0.35)';
            ctx.strokeStyle = 'rgba(200, 220, 255, 0.6)';
            ctx.lineWidth = 2;
            
            // Draw rounded rectangle for glass effect
            ctx.beginPath();
            const radius = 8;
            ctx.moveTo(boxX + radius, boxY);
            ctx.lineTo(boxX + boxWidth - radius, boxY);
            ctx.quadraticCurveTo(boxX + boxWidth, boxY, boxX + boxWidth, boxY + radius);
            ctx.lineTo(boxX + boxWidth, boxY + boxHeight - radius);
            ctx.quadraticCurveTo(boxX + boxWidth, boxY + boxHeight, boxX + boxWidth - radius, boxY + boxHeight);
            ctx.lineTo(boxX + radius, boxY + boxHeight);
            ctx.quadraticCurveTo(boxX, boxY + boxHeight, boxX, boxY + boxHeight - radius);
            ctx.lineTo(boxX, boxY + radius);
            ctx.quadraticCurveTo(boxX, boxY, boxX + radius, boxY);
            ctx.closePath();
            
            ctx.fill();
            ctx.stroke();
            
            // Draw text with opacity
            ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
            ctx.font = 'bold 16px Arial';
            ctx.fillText('Regression', boxX + 12, boxY + 22);
            
            ctx.font = '14px "Courier New", monospace';
            
            let yPos = boxY + 44;
            boxLines.forEach(line => {
                ctx.fillText(line, boxX + 12, yPos);
                yPos += 20;
            });
            
            ctx.globalAlpha = 1;
        }
    }
};

Chart.register(statsPlugin);

// Plugin to draw white background
const whiteBackgroundPlugin = {
    id: 'whiteBackground',
    beforeDraw: (chart) => {
        const ctx = chart.ctx;
        ctx.save();
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, chart.width, chart.height);
        ctx.restore();
    }
};

Chart.register(whiteBackgroundPlugin);

// Parse CSV data
async function loadData() {
    const response = await fetch('data.csv');
    const text = await response.text();
    const lines = text.trim().split('\n');
    const headers = lines[0].split(',');
    
    csvData = lines.slice(1).map(line => {
        // Handle commas within quotes
        const values = [];
        let current = '';
        let inQuotes = false;
        
        for (let char of line) {
            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
                values.push(current.trim());
                current = '';
            } else {
                current += char;
            }
        }
        values.push(current.trim());
        
        return {
            'PLAYS SPORT?': values[0],
            'SPORT': values[1],
            'NUM SPORTS': parseFloat(values[2]) || 0,
            'SCHOOL/CLUB SPORT': values[3],
            '#AP TAKEN': parseFloat(values[4]) || 0,
            '#AP JR YEAR': parseFloat(values[5]) || 0
        };
    });
    
    createChart();
}

function calculateRegression(dataPoints) {
    const n = dataPoints.length;
    const sumX = dataPoints.reduce((sum, p) => sum + p.x, 0);
    const sumY = dataPoints.reduce((sum, p) => sum + p.y, 0);
    const sumXY = dataPoints.reduce((sum, p) => sum + p.x * p.y, 0);
    const sumX2 = dataPoints.reduce((sum, p) => sum + p.x * p.x, 0);
    const sumY2 = dataPoints.reduce((sum, p) => sum + p.y * p.y, 0);
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    
    // Calculate R²
    const meanY = sumY / n;
    const ssTotal = dataPoints.reduce((sum, p) => sum + Math.pow(p.y - meanY, 2), 0);
    const ssResidual = dataPoints.reduce((sum, p) => {
        const predicted = slope * p.x + intercept;
        return sum + Math.pow(p.y - predicted, 2);
    }, 0);
    const r2 = 1 - (ssResidual / ssTotal);
    
    // Calculate correlation coefficient
    const r = Math.sqrt(r2) * (slope >= 0 ? 1 : -1);
    
    return { slope, intercept, r2, r, n };
}

function displayStats(stats, xAxis, yAxis) {
    currentStats = document.getElementById('showRegression').checked ? stats : null;
}

function createChart() {
    const xAxis = document.getElementById('xAxis').value;
    const yAxis = document.getElementById('yAxis').value;
    const xStep = parseFloat(document.getElementById('xStep').value);
    const yStep = parseFloat(document.getElementById('yStep').value);
    const showRegression = document.getElementById('showRegression').checked;
    const showResiduals = document.getElementById('showResiduals').checked;
    
    // If showing residuals, regression line must be shown
    const effectiveShowRegression = showRegression || showResiduals;
    
    // Prepare data points
    const dataPoints = csvData.map(row => ({
        x: row[xAxis],
        y: row[yAxis],
        sport: row['PLAYS SPORT?'] === 'Yes'
    }));

    // Separate by sports participation
    let playsSports, noSports;
    
    // Calculate regression for all data
    const stats = calculateRegression(dataPoints);
    displayStats(stats, xAxis, yAxis);
    
    // Transform data if showing residuals
    if (showResiduals) {
        // Calculate residuals: residual = actual y - predicted y
        const residualPoints = dataPoints.map(d => ({
            x: d.x,
            y: d.y - (stats.slope * d.x + stats.intercept), // residual
            sport: d.sport
        }));
        
        playsSports = residualPoints.filter(d => d.sport);
        noSports = residualPoints.filter(d => !d.sport);
    } else {
        playsSports = dataPoints.filter(d => d.sport);
        noSports = dataPoints.filter(d => !d.sport);
    }
    
    // Create regression line data
    const xMin = Math.min(...dataPoints.map(d => d.x));
    const xMax = Math.max(...dataPoints.map(d => d.x));
    const yMin = Math.min(...dataPoints.map(d => d.y));
    const yMax = Math.max(...dataPoints.map(d => d.y));
    
    // Calculate max range to ensure 1:1 aspect ratio (add one unit buffer)
    let maxRange, yAxisMax, yAxisMin;
    
    if (showResiduals) {
        // For residuals, center around 0
        const allResiduals = [...playsSports, ...noSports].map(d => d.y);
        const maxResidual = Math.max(...allResiduals.map(Math.abs));
        maxRange = Math.max(xMax, yMax) + 1;
        yAxisMax = maxResidual + 1;
        yAxisMin = -(maxResidual + 1);
    } else {
        maxRange = Math.max(xMax, yMax) + 1;
        yAxisMax = maxRange;
        yAxisMin = 0;
    }
    
    // Extend regression line to full graph limits
    let regressionLine;
    if (showResiduals) {
        // Residual plot shows y=0 line (perfect prediction)
        regressionLine = [
            { x: 0, y: 0 },
            { x: maxRange, y: 0 }
        ];
    } else {
        regressionLine = [
            { x: 0, y: stats.slope * 0 + stats.intercept },
            { x: maxRange, y: stats.slope * maxRange + stats.intercept }
        ];
    }

    const ctx = document.getElementById('scatterChart').getContext('2d');
    
    if (chart) {
        chart.destroy();
    }
    
    const datasets = [{
        label: 'Plays Sports',
        data: playsSports,
        backgroundColor: 'rgba(54, 162, 235, 0.6)',
        borderColor: 'rgba(54, 162, 235, 1)',
        borderWidth: 1,
        pointRadius: 6,
        pointHoverRadius: 8
    }, {
        label: 'No Sports',
        data: noSports,
        backgroundColor: 'rgba(255, 99, 132, 0.6)',
        borderColor: 'rgba(255, 99, 132, 1)',
        borderWidth: 1,
        pointRadius: 6,
        pointHoverRadius: 8
    }];
    
    if (effectiveShowRegression) {
        datasets.push({
            label: 'Regression Line',
            data: regressionLine,
            type: 'line',
            borderColor: 'rgba(75, 192, 192, 1)',
            borderWidth: 2,
            fill: false,
            pointRadius: 0,
            pointHoverRadius: 0,
            tension: 0
        });
    }
    
    chart = new Chart(ctx, {
        type: 'scatter',
        data: {
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            aspectRatio: 1,
            plugins: {
                title: {
                    display: true,
                    text: showResiduals ? `Residual Plot: ${yAxis} vs ${xAxis}` : `${yAxis} vs ${xAxis}`,
                    font: {
                        size: 16
                    }
                },
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `${context.dataset.label}: (${context.parsed.x}, ${context.parsed.y})`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: xAxis,
                        font: {
                            size: 14,
                            weight: 'bold'
                        }
                    },
                    beginAtZero: true,
                    max: maxRange,
                    ticks: {
                        stepSize: xStep
                    },
                    grid: {
                        display: true
                    }
                },
                y: {
                    title: {
                        display: true,
                        text: showResiduals ? 'Residuals' : yAxis,
                        font: {
                            size: 14,
                            weight: 'bold'
                        }
                    },
                    beginAtZero: !showResiduals,
                    max: yAxisMax,
                    min: yAxisMin,
                    ticks: {
                        stepSize: yStep
                    },
                    grid: {
                        display: true
                    }
                }
            },
            animation: {
                duration: 1000
            }
        }
    });
}

async function exportToGif() {
    const button = document.getElementById('exportBtn');
    button.disabled = true;
    button.textContent = 'Generating PNG...';
    
    try {
        // Wait for chart to be fully rendered
        await new Promise(resolve => setTimeout(resolve, 500));
        
        const chartCanvas = chart.canvas;
        
        // Convert canvas to blob and download
        chartCanvas.toBlob(function(blob) {
            if (!blob) {
                throw new Error('Failed to create image');
            }
            
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'scatterplot.png';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            button.disabled = false;
            button.textContent = 'Export as PNG';
        }, 'image/png');
        
    } catch (error) {
        console.error('Error generating image:', error);
        alert('Error generating image: ' + error.message);
        button.disabled = false;
        button.textContent = 'Export as PNG';
    }
}

async function exportVideo() {
    const button = document.getElementById('exportVideoBtn');
    button.disabled = true;
    button.textContent = 'Recording...';
    
    try {
        const canvas = chart.canvas;
        const stream = canvas.captureStream(60); // 60 FPS for higher quality
        const mediaRecorder = new MediaRecorder(stream, {
            mimeType: 'video/webm;codecs=vp9',
            videoBitsPerSecond: 8000000 // Increased bitrate for better quality
        });
        
        const chunks = [];
        mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
        mediaRecorder.onstop = () => {
            const blob = new Blob(chunks, { type: 'video/webm' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'scatterplot-animation.webm';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            button.disabled = false;
            button.textContent = 'Export as Video';
        };
        
        mediaRecorder.start();
        
        // Animate the chart
        await animateChart();
        
        // Stop recording
        mediaRecorder.stop();
        
    } catch (error) {
        console.error('Error creating video:', error);
        alert('Error creating video: ' + error.message);
        button.disabled = false;
        button.textContent = 'Export as Video';
    }
}

async function animateChart() {
    const xAxis = document.getElementById('xAxis').value;
    const yAxis = document.getElementById('yAxis').value;
    const xStep = parseFloat(document.getElementById('xStep').value);
    const yStep = parseFloat(document.getElementById('yStep').value);
    const showRegression = document.getElementById('showRegression').checked;
    const showResiduals = document.getElementById('showResiduals').checked;
    
    const effectiveShowRegression = showRegression || showResiduals;
    
    // Get all data points
    const dataPoints = csvData.map(row => ({
        x: row[xAxis],
        y: row[yAxis],
        sport: row['PLAYS SPORT?'] === 'Yes'
    }));
    
    let playsSports, noSports;
    
    // Calculate regression and max range
    const stats = calculateRegression(dataPoints);
    const xMax = Math.max(...dataPoints.map(d => d.x));
    const yMax = Math.max(...dataPoints.map(d => d.y));
    
    // Transform to residuals if needed
    if (showResiduals) {
        const residualPoints = dataPoints.map(d => ({
            x: d.x,
            y: d.y - (stats.slope * d.x + stats.intercept),
            sport: d.sport
        }));
        playsSports = residualPoints.filter(d => d.sport);
        noSports = residualPoints.filter(d => !d.sport);
    } else {
        playsSports = dataPoints.filter(d => d.sport);
        noSports = dataPoints.filter(d => !d.sport);
    }
    
    let maxRange, yAxisMax, yAxisMin;
    if (showResiduals) {
        const allResiduals = [...playsSports, ...noSports].map(d => d.y);
        const maxResidual = Math.max(...allResiduals.map(Math.abs));
        maxRange = Math.max(xMax, yMax) + 1;
        yAxisMax = maxResidual + 1;
        yAxisMin = -(maxResidual + 1);
    } else {
        maxRange = Math.max(xMax, yMax) + 1;
        yAxisMax = maxRange;
        yAxisMin = 0;
    }
    
    let regressionLine;
    if (showResiduals) {
        regressionLine = [
            { x: 0, y: 0 },
            { x: maxRange, y: 0 }
        ];
    } else {
        regressionLine = [
            { x: 0, y: stats.slope * 0 + stats.intercept },
            { x: maxRange, y: stats.slope * maxRange + stats.intercept }
        ];
    }
    
    // Shuffle data points for random appearance
    const shuffledSports = [...playsSports].sort(() => Math.random() - 0.5);
    const shuffledNoSports = [...noSports].sort(() => Math.random() - 0.5);
    
    const canvas = document.getElementById('scatterChart');
    const ctx = canvas.getContext('2d');
    
    // Capture current size before animation
    const currentWidth = canvas.width;
    const currentHeight = canvas.height;
    
    // Create initial chart with empty data - use non-responsive during animation
    if (chart) chart.destroy();
    
    const animationOptions = {
        responsive: false,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
            title: {
                display: true,
                text: showResiduals ? `Residual Plot: ${yAxis} vs ${xAxis}` : `${yAxis} vs ${xAxis}`,
                font: { size: 16 }
            },
            legend: {
                display: true,
                position: 'top'
            }
        },
        scales: {
            x: {
                title: {
                    display: true,
                    text: xAxis,
                    font: { size: 14, weight: 'bold' }
                },
                beginAtZero: true,
                max: maxRange,
                ticks: { stepSize: xStep },
                grid: { 
                    display: true,
                    color: 'rgba(0, 0, 0, 0.1)'
                }
            },
            y: {
                title: {
                    display: true,
                    text: showResiduals ? 'Residuals' : yAxis,
                    font: { size: 14, weight: 'bold' }
                },
                beginAtZero: !showResiduals,
                max: yAxisMax,
                min: yAxisMin,
                ticks: { stepSize: yStep },
                grid: { 
                    display: true,
                    color: 'rgba(0, 0, 0, 0.1)'
                }
            }
        }
    };
    
    // Set canvas to exact size for animation
    canvas.width = currentWidth;
    canvas.height = currentHeight;
    
    chart = new Chart(ctx, {
        type: 'scatter',
        data: {
            datasets: [{
                label: 'Plays Sports',
                data: [],
                backgroundColor: 'rgba(54, 162, 235, 0.6)',
                borderColor: 'rgba(54, 162, 235, 1)',
                borderWidth: 1,
                pointRadius: 6
            }, {
                label: 'No Sports',
                data: [],
                backgroundColor: 'rgba(255, 99, 132, 0.6)',
                borderColor: 'rgba(255, 99, 132, 1)',
                borderWidth: 1,
                pointRadius: 6
            }]
        },
        options: animationOptions
    });
    
    // Small delay to ensure chart is ready
    await new Promise(resolve => setTimeout(resolve, 50));
    
    // Phase 1: Animate dots and line together (1 second)
    const totalFrames = 30; // 1 second at 30fps
    let previousSportsCount = 0;
    let previousNoSportsCount = 0;
    
    for (let i = 0; i <= totalFrames; i++) {
        const progress = i / totalFrames;
        
        // Calculate how many dots to show based on progress
        const currentSportsCount = Math.floor(progress * playsSports.length);
        const currentNoSportsCount = Math.floor(progress * noSports.length);
        
        const visibleSports = shuffledSports.slice(0, currentSportsCount);
        const visibleNoSports = shuffledNoSports.slice(0, currentNoSportsCount);
        
        // Create point radius arrays with pop effect for new dots
        const sportsRadii = visibleSports.map((_, idx) => {
            if (idx >= previousSportsCount) {
                // New dot - pop effect (small to normal over 3 frames)
                const framesOld = currentSportsCount - idx;
                const popProgress = Math.min(framesOld / 3, 1);
                return 2 + (4 * Math.sin(popProgress * Math.PI * 0.5)); // 2 to 6
            }
            return 6; // Normal size for existing dots
        });
        
        const noSportsRadii = visibleNoSports.map((_, idx) => {
            if (idx >= previousNoSportsCount) {
                // New dot - pop effect
                const framesOld = currentNoSportsCount - idx;
                const popProgress = Math.min(framesOld / 3, 1);
                return 2 + (4 * Math.sin(popProgress * Math.PI * 0.5));
            }
            return 6;
        });
        
        // Update chart data
        chart.data.datasets[0].data = visibleSports;
        chart.data.datasets[0].pointRadius = sportsRadii;
        chart.data.datasets[1].data = visibleNoSports;
        chart.data.datasets[1].pointRadius = noSportsRadii;
        
        previousSportsCount = currentSportsCount;
        previousNoSportsCount = currentNoSportsCount;
        
        // Add regression line if enabled
        if (effectiveShowRegression && i > 0) {
            let partialLine;
            if (showResiduals) {
                partialLine = [
                    { x: 0, y: 0 },
                    { x: maxRange * progress, y: 0 }
                ];
            } else {
                partialLine = [
                    { x: 0, y: stats.slope * 0 + stats.intercept },
                    { x: maxRange * progress, y: stats.slope * (maxRange * progress) + stats.intercept }
                ];
            }
            
            // Check if regression line dataset exists
            if (chart.data.datasets.length === 2) {
                chart.data.datasets.push({
                    label: 'Regression Line',
                    data: partialLine,
                    type: 'line',
                    borderColor: 'rgba(75, 192, 192, 1)',
                    borderWidth: 2,
                    fill: false,
                    pointRadius: 0,
                    tension: 0
                });
            } else {
                chart.data.datasets[2].data = partialLine;
            }
            
            // Update equation position to follow line tip
            if (!showResiduals) {
                animationState.equationX = maxRange * progress;
                animationState.equationY = stats.slope * (maxRange * progress) + stats.intercept;
                animationState.showEquation = true;
            }
        }
        
        chart.update('none'); // Update without animation
        
        await new Promise(resolve => setTimeout(resolve, 33)); // 30fps
    }
    
    // Reset to uniform radius
    chart.data.datasets[0].pointRadius = 6;
    chart.data.datasets[1].pointRadius = 6;
    
    // Phase 2: If regression is enabled, animate equation following line and then fade in stats
    if (effectiveShowRegression && !showResiduals) {
        currentStats = stats;
        animationState.showEquation = true;
        
        // Keep showing equation while line is drawn (no stats box yet)
        chart.update('none');
        
        // Wait for line to finish drawing before showing stats box
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Animate stats box sliding in from right and fading in (1 second)
        const slideFrames = 30;
        for (let i = 0; i <= slideFrames; i++) {
            const progress = i / slideFrames;
            // Ease out cubic
            const easeProgress = 1 - Math.pow(1 - progress, 3);
            
            // Only show edge of box - goes from 280 to 200 (keeps 80px on screen)
            animationState.statsBoxOffset = 280 * (1 - easeProgress);
            animationState.statsBoxOpacity = easeProgress;
            
            chart.update('none');
            await new Promise(resolve => setTimeout(resolve, 33));
        }
        
        // Keep equation visible for pulsing
        chart.update('none');
    }
    
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const pulseDuration = parseInt(document.getElementById('pulseDuration').value) * 1000; // Convert to milliseconds
    const pulseInterval = 2000; // Pulse every 2 seconds
    const startTime = Date.now();
    
    while (Date.now() - startTime < pulseDuration) {
        const elapsed = Date.now() - startTime;
        const pulsePhase = (elapsed % pulseInterval) / pulseInterval;
        
        // Calculate pulse scale (1.0 to 1.3 and back)
        const scale = 1 + 0.3 * Math.sin(pulsePhase * Math.PI);
        
        // Update point sizes
        chart.data.datasets[0].pointRadius = 6 * scale;
        chart.data.datasets[1].pointRadius = 6 * scale;
        
        if (effectiveShowRegression && chart.data.datasets.length > 2) {
            chart.data.datasets[2].borderWidth = 2 * scale;
        }
        
        chart.update('none');
        
        await new Promise(resolve => setTimeout(resolve, 33)); // 30fps
    }
    
    // Reset to normal sizes
    chart.data.datasets[0].pointRadius = 6;
    chart.data.datasets[1].pointRadius = 6;
    if (effectiveShowRegression && chart.data.datasets.length > 2) {
        chart.data.datasets[2].borderWidth = 2;
    }
    chart.update('none');
    
    await new Promise(resolve => setTimeout(resolve, 1000));
}

function getChartOptions(xAxis, yAxis, xStep, yStep, maxRange) {
    return {
        responsive: true,
        maintainAspectRatio: true,
        aspectRatio: 1,
        animation: false,
        plugins: {
            title: {
                display: true,
                text: `${yAxis} vs ${xAxis}`,
                font: { size: 16 }
            },
            legend: {
                display: true,
                position: 'top'
            }
        },
        scales: {
            x: {
                title: {
                    display: true,
                    text: xAxis,
                    font: { size: 14, weight: 'bold' }
                },
                beginAtZero: true,
                max: maxRange,
                ticks: { stepSize: xStep },
                grid: { 
                    display: true,
                    color: 'rgba(0, 0, 0, 0.1)'
                }
            },
            y: {
                title: {
                    display: true,
                    text: yAxis,
                    font: { size: 14, weight: 'bold' }
                },
                beginAtZero: true,
                max: maxRange,
                ticks: { stepSize: yStep },
                grid: { 
                    display: true,
                    color: 'rgba(0, 0, 0, 0.1)'
                }
            }
        }
    };
}

// Event listeners
document.addEventListener('DOMContentLoaded', function() {
    document.getElementById('xAxis').addEventListener('change', createChart);
    document.getElementById('yAxis').addEventListener('change', createChart);
    document.getElementById('xStep').addEventListener('change', createChart);
    document.getElementById('yStep').addEventListener('change', createChart);
    document.getElementById('showRegression').addEventListener('change', createChart);
    document.getElementById('showResiduals').addEventListener('change', createChart);
    document.getElementById('exportBtn').addEventListener('click', exportToGif);
    document.getElementById('exportVideoBtn').addEventListener('click', exportVideo);
    
    // Load data on page load
    loadData();
});
