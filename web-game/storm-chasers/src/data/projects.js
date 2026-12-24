export default [
    {
        id: 'ef4-intercept',
        type: 'intercept',
        title: 'EF4 Vortex Core Intercept',
        titleSmall: [ 'EF4', 'Intercept' ],
        url: 'DEPLOY CONTRACT',
        attributes:
        {
            role: 'Hold 5.5m-22m Ring (10s)',
            at: 'Return to Field HQ Uplink',
            with: 'Reward +350 PTS'
        },
        distinctions: [ 'awwwards', 'cssda', 'fwa' ],
        images:
        [
            'vfx-tornado.ktx',
            'particles-system.ktx'
        ]
    },
    {
        id: 'blizzard-relay',
        type: 'relay',
        preset: 'blizzard',
        timeLimit: 85,
        waypoints: [ 'lab', 'altar', 'bowling', 'landing' ],
        rewardPoints: 280,
        title: 'Sub-Zero Blizzard Relay',
        titleSmall: [ 'Blizzard', 'Relay' ],
        url: 'DEPLOY CONTRACT',
        attributes:
        {
            role: '4 Cryo Weather Stations',
            at: 'Snow Drift Under 85s',
            with: 'Reward +280 PTS'
        },
        distinctions: [ 'awwwards', 'fwa' ],
        images:
        [
            'infinite-world.ktx',
            'stylized-low-poly.ktx'
        ]
    },
    {
        id: 'monsoon-beacons',
        type: 'relay',
        preset: 'monsoon',
        timeLimit: 95,
        waypoints: [ 'social', 'circuit', 'timeMachine', 'behindTheScene', 'landing' ],
        rewardPoints: 300,
        title: 'Monsoon Telemetry Run',
        titleSmall: [ 'Monsoon', 'Telemetry' ],
        url: 'DEPLOY CONTRACT',
        attributes:
        {
            role: '5 Storm Sensor Beacons',
            at: 'Crosswind Under 95s',
            with: 'Reward +300 PTS'
        },
        distinctions: [ 'awwwards', 'cssda' ],
        images:
        [
            'holographic-terrain.ktx',
            'organic-sphere.ktx'
        ]
    },
    {
        id: 'circuit-storm',
        type: 'circuit',
        stormMode: true,
        targetMs: 42000,
        rewardPoints: 320,
        title: 'Storm Circuit Calibration',
        titleSmall: [ 'Storm', 'Circuit' ],
        url: 'START STORM LAP',
        attributes:
        {
            role: 'Wet Supercell Track Lap',
            at: 'Target Under 00:42:000',
            with: 'Board circuit.storm_ms'
        },
        distinctions: [ 'awwwards', 'cssda', 'fwa' ],
        images:
        [
            'vfx-flames.ktx',
            'doom-portal.ktx'
        ]
    },
    {
        id: 'circuit-dry',
        type: 'circuit',
        stormMode: false,
        targetMs: 34000,
        rewardPoints: 220,
        title: 'Dry Circuit Sprint',
        titleSmall: [ 'Dry', 'Sprint' ],
        url: 'START DRY LAP',
        attributes:
        {
            role: 'Clear Asphalt Track Lap',
            at: 'Target Under 00:34:000',
            with: 'Board circuit.dry_ms'
        },
        distinctions: [ 'awwwards' ],
        images:
        [
            'threejs-journey.ktx',
            'bounce-friday.ktx'
        ]
    }
]
