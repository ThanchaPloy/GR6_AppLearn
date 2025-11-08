# App-Lean Backend API Documentation

## Overview
Comprehensive backend API system for educational platform with coin-based rewards, role-based access control, and complete learning management features.

## Authentication
All protected routes require JWT token via `pbAuth` middleware.
- **Headers**: `Authorization: Bearer <token>`
- **Roles**: `student`, `teacher`, `admin`

## API Systems

### 1. Students Coins Management API (`/api/students`)

Complete coin system for student rewards and engagement.

#### Endpoints
- `GET /coins` - Get student's current coin balance
- `POST /coins/add` - Add coins to student (teachers only)
- `POST /coins/spend` - Spend coins on purchases
- `GET /coins/history` - Get coin transaction history
- `GET /purchases` - Get student's purchase history

#### Features
- ✅ Secure coin transactions with validation
- ✅ Transaction history tracking
- ✅ Purchase tracking and metadata
- ✅ Role-based coin management
- ✅ Automatic balance calculations

#### Example Usage
```javascript
// Get student coins
GET /api/students/coins

// Add reward coins (teachers)
POST /api/students/coins/add
{
  "studentId": "student123",
  "amount": 50,
  "reason": "Completed assignment",
  "source": "assignment_grade"
}

// Spend coins
POST /api/students/coins/spend
{
  "amount": 30,
  "reason": "Bought virtual item",
  "category": "store_purchase"
}
```

---

### 2. Store System API (`/api/store`)

Virtual marketplace for students to spend earned coins.

#### Endpoints
- `GET /items` - Get store catalog with categories
- `GET /items/:id` - Get specific item details
- `POST /purchase` - Purchase item with coins
- `GET /my-purchases` - Get student's owned items
- `GET /categories` - Get item categories

#### Features
- ✅ Comprehensive item catalog (study tools, cosmetics, rewards)
- ✅ Coin-based purchase system
- ✅ Purchase confirmation workflow
- ✅ Ownership tracking and validation
- ✅ Category-based organization

#### Store Catalog
- **Study Tools**: Pomodoro Timer (50 coins), Study Planner (75 coins)
- **Cosmetics**: Avatar frames, badges, themes
- **Physical Rewards**: School supplies, gift cards
- **Virtual Rewards**: Extra submission attempts, deadline extensions

---

### 3. Quiz System API (`/api/quizzes`)

Comprehensive quiz management with auto-grading and progress tracking.

#### Endpoints
- `GET /` - Get available quizzes
- `POST /` - Create new quiz (teachers)
- `GET /:id` - Get quiz details
- `POST /:id/attempt` - Submit quiz attempt
- `GET /:id/attempts` - Get quiz attempts
- `GET /:id/statistics` - Get quiz analytics (teachers)
- `GET /student/my-attempts` - Get student's quiz history

#### Features
- ✅ Multiple choice question support
- ✅ Auto-grading with immediate feedback
- ✅ Attempt tracking and scoring
- ✅ Coin rewards based on performance
- ✅ Comprehensive analytics for teachers
- ✅ Time limits and attempt restrictions

#### Quiz Structure
```javascript
{
  "title": "Math Quiz Chapter 1",
  "description": "Basic arithmetic operations",
  "questions": [
    {
      "question": "What is 2+2?",
      "options": ["3", "4", "5", "6"],
      "correct_answer": 1,
      "points": 10
    }
  ],
  "time_limit": 1800,
  "max_attempts": 3,
  "coin_reward": 25
}
```

---

### 4. Assignments & Submissions API (`/api/assignments`, `/api/submissions`)

Complete assignment lifecycle with grading and rewards.

#### Assignments Endpoints
- `GET /` - Get assignments
- `POST /` - Create assignment (teachers)
- `GET /:id` - Get assignment details
- `PUT /:id` - Update assignment
- `GET /:id/submissions` - Get assignment submissions
- `GET /:id/statistics` - Get assignment analytics

#### Submissions Endpoints
- `POST /` - Submit assignment
- `GET /student/my-submissions` - Get student submissions
- `PUT /:id/grade` - Grade submission (teachers)
- `GET /:id/feedback` - Get detailed feedback

#### Features
- ✅ File upload support with validation
- ✅ Automatic late submission detection
- ✅ Grade-based coin rewards (A=50, B=40, C=30, D=20 coins)
- ✅ Detailed progress analytics
- ✅ Submission history and versioning
- ✅ Teacher feedback and comments

---

### 5. Classes & Enrollments API (`/api/classes`, `/api/enrollments`)

Complete classroom management with student analytics.

#### Classes Endpoints
- `GET /` - Get classes
- `POST /` - Create class (teachers)
- `GET /:id` - Get class details
- `GET /:id/students` - Get enrolled students
- `GET /:id/statistics` - Get class analytics

#### Enrollments Endpoints
- `POST /` - Enroll student
- `GET /student/my-classes` - Get student's classes
- `PUT /:id/approve` - Approve enrollment (teachers)
- `GET /:id/progress` - Get student progress

#### Features
- ✅ Enrollment approval workflow
- ✅ Student progress tracking
- ✅ Class performance analytics
- ✅ Automated statistics calculation
- ✅ Role-based class management

#### Analytics Provided
- Total/active enrollments
- Assignment completion rates
- Quiz performance averages
- Individual student progress
- Class-wide statistics

---

### 6. Materials & Files API (`/api/materials`)

Enhanced educational content management system.

#### Endpoints
- `GET /` - Get all materials
- `POST /upload` - Upload new material (teachers)
- `GET /class/:classId` - Get class materials
- `GET /student/my-materials` - Get student's accessible materials
- `GET /teacher/my-materials` - Get teacher's materials
- `GET /:id/download` - Access material (with tracking)
- `GET /:id/statistics` - Get material analytics (teachers)
- `GET /search` - Search materials
- `DELETE /:id` - Delete material (teachers)

#### Enhanced Features
- ✅ **Role-based Access Control**: Students only see published materials from enrolled classes
- ✅ **Scheduled Publishing**: Materials can be scheduled for future release
- ✅ **Download Tracking**: Track who accessed what materials and when
- ✅ **File Upload Support**: Multiple file attachments with proper validation
- ✅ **YouTube & External Links**: Support for external educational content
- ✅ **Access Analytics**: Detailed statistics for teachers on material usage
- ✅ **Advanced Search**: Filter by class, topic, author, file type
- ✅ **Bulk Operations**: Manage multiple materials simultaneously

#### Material Access Control
```javascript
// Student access validation
- Must be enrolled in material's class
- Material must be published (not scheduled for future)
- Access is logged for analytics

// Teacher access
- Can view all materials they created
- Can see detailed access statistics
- Can schedule materials for future publication
```

#### Access Tracking Features
- Download/view tracking with timestamps
- User access patterns and frequency
- Class engagement analytics
- Student access rates per material

---

## Database Collections Used

### Core Collections
- `students` - Student profiles with coin balances
- `classes` - Class information and settings
- `enrollments` - Student-class relationships
- `assignments` - Assignment details and requirements
- `submissions` - Student assignment submissions
- `quizzes` - Quiz definitions and settings
- `quiz_attempts` - Student quiz attempts and scores
- `materials` - Educational materials and files

### Tracking Collections (Optional)
- `material_access` - Track material downloads and access
- `coin_transactions` - Detailed coin transaction history

## Integration Features

### Coin Reward System
All major activities reward coins to encourage engagement:
- **Quiz Completion**: 10-50 coins based on score
- **Assignment Grades**: 20-50 coins (D-A grades)
- **Perfect Attendance**: Bonus coins for active participation
- **Early Submission**: Bonus coins for submitting before deadline

### Role-Based Security
- **Students**: Can only access their enrolled classes and published content
- **Teachers**: Full access to their classes and materials with analytics
- **Admins**: Complete system access for management

### Cross-System Analytics
- Student progress across all systems
- Class performance metrics
- Material engagement rates
- Coin economy analytics

## Error Handling

All APIs include comprehensive error handling:
- Authentication validation
- Permission checking
- Data validation
- Detailed error messages
- Proper HTTP status codes

## File Upload Support

Supports multiple file types with validation:
- Documents: PDF, DOC, DOCX
- Images: JPG, PNG, GIF
- Archives: ZIP, RAR
- Size limits and security validation

## Usage Examples

### Student Workflow
1. Login and get enrolled classes
2. View available materials and assignments
3. Complete quizzes and earn coins
4. Submit assignments for grading
5. Spend coins in virtual store

### Teacher Workflow
1. Create classes and manage enrollments
2. Upload educational materials
3. Create assignments and quizzes
4. Grade submissions and provide feedback
5. View analytics and student progress

---

## Next Steps for Frontend Integration

1. **API Integration**: Replace localStorage with actual API calls
2. **Authentication**: Implement JWT token management
3. **File Uploads**: Add file upload components for assignments/materials
4. **Real-time Updates**: Add WebSocket support for live notifications
5. **Analytics Dashboard**: Create comprehensive reporting interface

This backend provides a complete foundation for a modern educational platform with engaging coin-based rewards and comprehensive learning management features.