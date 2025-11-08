import express from 'express';
import pbAdmin from '../pbAdminClient.js';
import pbAuth from '../middlewares/pbAuth.js';

const router = express.Router();

// Generate random meeting code
function generateMeetingCode() {
	return Math.random().toString(36).substr(2, 8).toUpperCase();
}

// Create meeting for a class (teacher/admin)
router.post('/', pbAuth, async (req, res) => {
	try {
		const { title, desciption, start_date, end_date, all_day, class: classId, link } = req.body || {};
		
		if (!title || !start_date || !classId) {
			return res.status(400).json({ success: false, message: 'Missing title, start_date, or class' });
		}

		const meetingCode = generateMeetingCode();
		const meetingData = {
			title,
			desciption: desciption || '',
			start_date,
			end_date: end_date || start_date,
			all_day: all_day || false,
			class: classId,
			creator: req.user?.id,
			// Store meeting code and link in the description or use recurrence field for metadata
			recurrence: JSON.stringify({ 
				meeting_code: meetingCode,
				meeting_link: link || '',
				type: 'meeting'
			})
		};

		const meeting = await pbAdmin.collection('calendar_events').create(meetingData);
		
		// Return meeting with code visible
		const response = {
			...meeting,
			meeting_code: meetingCode,
			meeting_link: link || ''
		};
		
		res.status(201).json({ success: true, meeting: response });
	} catch (e) {
		console.error('Error creating meeting:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// List meetings for class
router.get('/class/:classId', async (req, res) => {
	try {
		const meetings = await pbAdmin.collection('calendar_events').getFullList({
			filter: `class = "${req.params.classId}"`,
			sort: '-created',
			expand: 'creator'
		});

		// Parse meeting metadata and add to response
		const meetingsWithCodes = meetings.map(meeting => {
			let meetingMeta = {};
			try {
				if (meeting.recurrence) {
					const parsed = typeof meeting.recurrence === 'string' 
						? JSON.parse(meeting.recurrence) 
						: meeting.recurrence;
					if (parsed.type === 'meeting') {
						meetingMeta = {
							meeting_code: parsed.meeting_code,
							meeting_link: parsed.meeting_link
						};
					}
				}
			} catch (e) {
				// ignore parsing errors
			}
			return { ...meeting, ...meetingMeta };
		});

		res.json({ success: true, meetings: meetingsWithCodes });
	} catch (e) {
		console.error('Error fetching meetings:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get single meeting
router.get('/:id', async (req, res) => {
	try {
		const meeting = await pbAdmin.collection('calendar_events').getOne(req.params.id, {
			expand: 'creator,class'
		});

		// Parse meeting metadata
		let meetingMeta = {};
		try {
			if (meeting.recurrence) {
				const parsed = typeof meeting.recurrence === 'string' 
					? JSON.parse(meeting.recurrence) 
					: meeting.recurrence;
				if (parsed.type === 'meeting') {
					meetingMeta = {
						meeting_code: parsed.meeting_code,
						meeting_link: parsed.meeting_link
					};
				}
			}
		} catch (e) {
			// ignore parsing errors
		}

		res.json({ success: true, meeting: { ...meeting, ...meetingMeta } });
	} catch (e) {
		console.error('Error fetching meeting:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Delete meeting
router.delete('/:id', pbAuth, async (req, res) => {
	try {
		await pbAdmin.collection('calendar_events').delete(req.params.id);
		res.json({ success: true, message: 'Meeting deleted successfully' });
	} catch (e) {
		console.error('Error deleting meeting:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Update meeting
router.put('/:id', pbAuth, async (req, res) => {
	try {
		const { title, desciption, start_date, end_date, all_day, link } = req.body || {};
		
		const updateData = {};
		if (title) updateData.title = title;
		if (desciption !== undefined) updateData.desciption = desciption;
		if (start_date) updateData.start_date = start_date;
		if (end_date) updateData.end_date = end_date;
		if (all_day !== undefined) updateData.all_day = all_day;
		
		// Update meeting metadata
		if (link !== undefined) {
			// Get existing recurrence data to preserve meeting_code
			const existing = await pbAdmin.collection('calendar_events').getOne(req.params.id);
			let existingMeta = {};
			try {
				if (existing.recurrence) {
					existingMeta = typeof existing.recurrence === 'string' 
						? JSON.parse(existing.recurrence) 
						: existing.recurrence;
				}
			} catch (e) {
				// ignore
			}
			
			updateData.recurrence = JSON.stringify({
				meeting_code: existingMeta.meeting_code || '',
				meeting_link: link || '',
				type: 'meeting'
			});
		}

		const meeting = await pbAdmin.collection('calendar_events').update(req.params.id, updateData);
		res.json({ success: true, meeting });
	} catch (e) {
		console.error('Error updating meeting:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

export default router;