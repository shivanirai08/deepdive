import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { useTheme } from '../lib/theme';

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement
);

function ChartVisualizations({ data }) {
    const theme = useTheme();
    const dark = theme === 'dark';
    if (!data || !Array.isArray(data) || data.length === 0) {
        return null;
    }

    // Deduplicate and sanitize data
    const safeData = data.filter(item => item && item.label && typeof item.value === 'number');

    if (safeData.length === 0) return null;

    const labels = safeData.map(d => d.label);
    const values = safeData.map(d => d.value);

    const INK = dark ? '#eceee9' : '#1b2330'
    const MUTED = dark ? '#98a1ae' : '#5c6675'
    const GRID = dark ? 'rgba(236,238,233,0.12)' : 'rgba(27,35,48,0.1)'
    const GAP = dark ? '#1a2029' : '#fbfbf8'
    const colors = dark
        ? ['#eceee9', '#8da2ff', '#f5d84a', '#6fc2b4', '#ff9d8a', '#98a1ae']
        : ['#1b2330', '#2b45c4', '#e3b800', '#4d8b80', '#b24a36', '#8a93a3']

    const chartData = {
        labels,
        datasets: [
            {
                label: 'Extracted figure',
                data: values,
                backgroundColor: colors.slice(0, values.length),
                borderColor: GAP,
                borderWidth: 2,
                borderRadius: 2,
            },
        ],
    }

    const font = { family: "'Hanken Grotesk', system-ui, sans-serif", size: 12 }

    const options = {
        responsive: true,
        plugins: {
            legend: { display: false },
            title: { display: false },
        },
        scales: {
            y: { ticks: { color: MUTED, font }, grid: { color: GRID }, border: { display: false } },
            x: { ticks: { color: INK, font }, grid: { display: false }, border: { color: INK } },
        },
    }

    const donutOptions = {
        responsive: true,
        cutout: '62%',
        plugins: { legend: { position: 'bottom', labels: { color: INK, font, boxWidth: 10, boxHeight: 10, padding: 14 } } },
    }

    return (
        <section className="figures" aria-label="Figures extracted from the sources">
            <h2>Figures from the sources</h2>
            <div className="figures-grid">
                <div className="figure-bar">
                    <Bar options={options} data={chartData} />
                </div>
                {safeData.length <= 6 && safeData.length > 1 && (
                    <div className="figure-donut">
                        <Doughnut options={donutOptions} data={chartData} />
                    </div>
                )}
            </div>
        </section>
    )
}

export default ChartVisualizations;
