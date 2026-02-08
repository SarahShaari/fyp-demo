document.addEventListener('DOMContentLoaded', function () {

    /* =========================================================
       DOM REFERENCES
       ========================================================= */
    const userGrowthCtx = document.getElementById('userGrowthChart');
    const encryptionRatioCtx = document.getElementById('encryptionRatioChart');
    const uploadActivityChart = document.getElementById('uploadActivityChart');
    const transferTrendChart = document.getElementById('transferTrendChart');
    const captchaEventsCtx = document.getElementById('captchaEventsChart');
    const transferStatusCtx = document.getElementById('transferStatusChart');
    const integrityCtx = document.getElementById('integrityChart');
    const avalancheDisplay = document.getElementById('avgAvalancheValue');
    const topCaptchaTarget = document.getElementById('topCaptchaTarget');
    const captchaAlert = document.getElementById('captchaAlert');

    /* =========================================================
       COMMON OPTIONS (NON-HORIZONTAL CHARTS ONLY)
       ========================================================= */
    const commonOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: true,
                position: 'top',
                labels: { color: '#666', font: { size: 11 } }
            },
            tooltip: { mode: 'index', intersect: false }
        },
        scales: {
            y: {
                beginAtZero: true,
                grid: { color: 'rgba(0,0,0,0.05)' },
                ticks: { color: '#888', font: { size: 10 } }
            },
            x: {
                grid: { display: false },
                ticks: { color: '#888', font: { size: 10 } }
            }
        }
    };

    /* =========================================================
       FETCH DATA
       ========================================================= */
    fetch('/api/admin/security_stats')
        .then(r => {
            if (!r.ok) throw new Error('Failed to load admin stats');
            return r.json();
        })
        .then(data => {
            renderUserGrowth(data);
            renderEncryptionRatio(data);
            renderUploadActivity(data);
            renderTransferTrend(data);
            renderCaptchaEvents(data);
            renderTransferStatus(data);
            renderIntegrityChart(data);

            if (avalancheDisplay) {
                avalancheDisplay.innerText = data.avg_avalanche + '%';
            }

            updateCaptchaSummary(data);
        })
        .catch(err => {
            console.error('Dashboard analytics error:', err);
        });

    /* =========================================================
       CHART RENDERERS
       ========================================================= */

    function renderUserGrowth(data) {
        if (!userGrowthCtx) return;

        new Chart(userGrowthCtx, {
            type: 'line',
            data: {
                labels: data.labels,
                datasets: [{
                    label: 'New Users',
                    data: data.user_growth,
                    borderColor: '#4e73df',
                    backgroundColor: 'rgba(78,115,223,0.08)',
                    borderWidth: 3,
                    tension: 0.3,
                    fill: true,
                    pointRadius: 3,
                    pointBackgroundColor: '#4e73df'
                }]
            },
            options: {
                ...commonOptions,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    },
                    tooltip: {
                        callbacks: {
                            label: ctx => `New Users: ${ctx.raw}`,
                            afterLabel: ctx =>
                                ctx.raw > 0
                                    ? 'Recent account registrations'
                                    : ''
                        }
                    }
                }
            }
        });
    }

    function renderEncryptionRatio(data) {
        if (!encryptionRatioCtx) return;
        new Chart(encryptionRatioCtx, {
            type: 'pie',
            data: {
                labels: data.encryption_ratio.labels,
                datasets: [{
                    data: data.encryption_ratio.counts,
                    backgroundColor: ['#1cc88a', '#f6c23e']
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } }
            }
        });
    }

    function renderUploadActivity(data) {
        if (!uploadActivityChart) return;

        new Chart(uploadActivityChart, {
            type: 'bar',
            data: {
                labels: data.labels,
                datasets: [{
                    label: 'Files Uploaded',
                    data: data.upload_activity,
                    backgroundColor: data.upload_activity.map(v =>
                        v > 0 ? '#36b9cc' : 'rgba(54,185,204,0.2)'
                    ),
                    borderRadius: 4,
                    maxBarThickness: 24
                }]
            },
            options: {
                ...commonOptions,
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: ctx => `Files Uploaded: ${ctx.raw}`,
                            afterLabel: ctx =>
                                ctx.raw === 0
                                    ? 'No uploads on this day'
                                    : 'User upload activity'
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1,
                            precision: 0
                        }
                    }
                }
            }
        });
    }

    function renderTransferTrend(data) {
        if (!transferTrendChart) return;

        new Chart(transferTrendChart, {
            type: 'line',
            data: {
                labels: data.labels,
                datasets: [{
                    label: 'Transfers',
                    data: data.transfer_trend,
                    borderColor: '#f6c23e',
                    backgroundColor: 'rgba(246,194,62,0.08)',
                    borderWidth: 2,
                    tension: 0.2,           // Lower tension = more honest trend
                    fill: true,
                    pointRadius: ctx => ctx.raw > 0 ? 5 : 2,
                    pointBackgroundColor: ctx =>
                        ctx.raw > 0 ? '#f6c23e' : 'rgba(246,194,62,0.4)'
                }]
            },
            options: {
                ...commonOptions,
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: ctx => `Transfers: ${ctx.raw}`,
                            afterLabel: ctx =>
                                ctx.raw > 0
                                    ? 'File transfer event recorded'
                                    : 'No transfers on this day'
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1,
                            precision: 0
                        }
                    }
                }
            }
        });
    }

    /* =========================================================
       CAPTCHA LOGS (HORIZONTAL, CUSTOM SCALES)
       ========================================================= */
    function renderCaptchaEvents(data) {
        if (!captchaEventsCtx) return;

        new Chart(captchaEventsCtx, {
            type: 'bar',
            data: {
                labels: data.captcha_events.labels,
                datasets: [{
                    label: 'CAPTCHA Failures',
                    data: data.captcha_events.counts,
                    backgroundColor: '#dc3545',
                    borderRadius: 6,
                    barThickness: 20
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                indexAxis: 'y',

                layout: {
                    padding: {
                        left: 20,   // 🔑 CRITICAL FIX
                        right: 20,
                        top: 10,
                        bottom: 10
                    }
                },

                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    }
                },

                scales: {
                    x: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1,
                            precision: 0
                        }
                    },
                    y: {
                        offset: true,
                        ticks: {
                            padding: 12,
                            font: { size: 12 }
                        },
                        grid: { display: false }
                    }
                }
            }
        });
    }


    function renderTransferStatus(data) {
        if (!transferStatusCtx) return;

        new Chart(transferStatusCtx, {
            type: 'doughnut',
            data: {
                labels: data.transfer_status.labels,
                datasets: [{
                    data: data.transfer_status.counts,
                    backgroundColor: [
                        '#0d6efd', // Pending
                        '#198754', // Delivered
                        '#ffc107', // Expired
                        '#dc3545'  // Failed / Revoked (if any)
                    ],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '65%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            boxWidth: 12,
                            padding: 15
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: ctx => `${ctx.label}: ${ctx.raw} transfers`
                        }
                    }
                }
            }
        });
    }


    function renderIntegrityChart(data) {
        if (!integrityCtx) return;

        new Chart(integrityCtx, {
            type: 'doughnut',
            data: {
                labels: ['Avalanche Effect', 'Remaining'],
                datasets: [{
                    data: [
                        data.avg_avalanche,
                        Math.max(0, 100 - data.avg_avalanche)
                    ],
                    backgroundColor: [
                        '#6f42c1',                // Purple = cryptography
                        'rgba(0,0,0,0.08)'
                    ],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '80%',
                rotation: -90,
                circumference: 180,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: ctx => `${ctx.raw}%`
                        }
                    }
                }
            }
        });
    }

    /* =========================================================
       CAPTCHA SUMMARY + ALERT
       ========================================================= */
    function updateCaptchaSummary(data) {
        if (!topCaptchaTarget || !data.captcha_events.counts.length) return;

        const maxIndex = data.captcha_events.counts.indexOf(
            Math.max(...data.captcha_events.counts)
        );

        topCaptchaTarget.innerText =
            data.captcha_events.labels[maxIndex].toUpperCase() +
            ` (${data.captcha_events.counts[maxIndex]} failures)`;

        if (captchaAlert && data.captcha_events.counts[maxIndex] > 50) {
            captchaAlert.classList.remove('d-none');
        }
    }

});
