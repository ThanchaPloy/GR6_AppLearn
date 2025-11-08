import PocketBase from 'pocketbase';

// Use pocketbase hostname when running inside Docker container
const pb = new PocketBase(process.env.POCKETBASE_URL || 'http://pocketbase:8090');

// Sample student names
const studentNames = [
  { firstName: 'John', lastName: 'Smith' },
  { firstName: 'Emma', lastName: 'Johnson' },
  { firstName: 'Michael', lastName: 'Williams' },
  { firstName: 'Sophia', lastName: 'Brown' },
  { firstName: 'William', lastName: 'Jones' },
  { firstName: 'Olivia', lastName: 'Garcia' },
  { firstName: 'James', lastName: 'Miller' },
  { firstName: 'Ava', lastName: 'Davis' },
  { firstName: 'Benjamin', lastName: 'Rodriguez' },
  { firstName: 'Isabella', lastName: 'Martinez' },
  { firstName: 'Lucas', lastName: 'Hernandez' },
  { firstName: 'Mia', lastName: 'Lopez' },
  { firstName: 'Henry', lastName: 'Gonzalez' },
  { firstName: 'Charlotte', lastName: 'Wilson' },
  { firstName: 'Alexander', lastName: 'Anderson' },
  { firstName: 'Amelia', lastName: 'Thomas' },
  { firstName: 'Daniel', lastName: 'Taylor' },
  { firstName: 'Harper', lastName: 'Moore' },
  { firstName: 'Matthew', lastName: 'Jackson' },
  { firstName: 'Evelyn', lastName: 'Martin' }
];

const classroomNames = [
  'Mathematics 101',
  'English Literature',
  'Computer Science Fundamentals',
  'Physics Advanced',
  'Chemistry Lab'
];

const assignmentTitles = [
  'Weekly Quiz',
  'Midterm Project',
  'Research Paper',
  'Lab Report',
  'Group Presentation',
  'Final Exam Preparation'
];

const materialTitles = [
  'Course Syllabus',
  'Lecture Notes - Week 1',
  'Study Guide',
  'Reference Materials',
  'Practice Problems'
];

async function main() {
  try {
    // Authenticate as admin
    console.log('🔐 Authenticating as admin...');
    await pb.admins.authWithPassword('66050762@kmitl.ac.th', 'Ploy1234');
    console.log('✅ Authenticated successfully\n');

    // Create 20 students
    console.log('👥 Creating 20 students...');
    const students = [];
    for (let i = 0; i < 20; i++) {
      const student = studentNames[i];
      const email = `${student.firstName.toLowerCase()}.${student.lastName.toLowerCase()}@student.com`;
      
      try {
        const user = await pb.collection('users').create({
          email: email,
          password: 'student123',
          passwordConfirm: 'student123',
          name: `${student.firstName} ${student.lastName}`,
          role: 'student',
          verified: true
        });
        students.push(user);
        console.log(`  ✓ Created student: ${user.name} (${user.email})`);
      } catch (err) {
        console.log(`  ⚠ Student ${email} might already exist, skipping...`);
        // Try to get existing user
        try {
          const existingUsers = await pb.collection('users').getFullList({
            filter: `email = "${email}"`
          });
          if (existingUsers.length > 0) {
            students.push(existingUsers[0]);
          }
        } catch (e) {}
      }
    }
    console.log(`✅ Created/Found ${students.length} students\n`);

    // Get teacher IDs
    console.log('👨‍🏫 Finding teachers...');
    const teacher1Email = '66050461@kmitl.ac.th';
    const teacher2Email = '66050904@kmitl.ac.th';
    
    const teachers = await pb.collection('users').getFullList({
      filter: `email = "${teacher1Email}" || email = "${teacher2Email}"`
    });
    
    if (teachers.length === 0) {
      console.log('❌ No teachers found! Please create teachers first.');
      return;
    }
    console.log(`✅ Found ${teachers.length} teacher(s)\n`);

    // Create 5 classrooms
    console.log('🏫 Creating 5 classrooms...');
    const classrooms = [];
    for (let i = 0; i < 5; i++) {
      const teacher = teachers[i % teachers.length]; // Alternate between teachers
      const classCode = `CLS${Date.now()}-${Math.random().toString(36).substr(2, 9)}`; // Unique code
      
      try {
        const classroom = await pb.collection('classes').create({
          name: classroomNames[i],
          description: `This is ${classroomNames[i]} course`,
          code: classCode, // Changed from class_code to code
          teacher: teacher.id,
          students: [] // Will add students later
        });
        classrooms.push(classroom);
        console.log(`  ✓ Created classroom: ${classroom.name} (${classCode}) - Teacher: ${teacher.email}`);
      } catch (err) {
        console.log(`  ⚠ Error creating classroom ${classroomNames[i]}: ${err.message}`);
        console.log(`  Details:`, err.data);
      }
    }
    console.log(`✅ Created ${classrooms.length} classrooms\n`);

    // Assign students to classrooms (each student gets 3 random classrooms)
    console.log('📚 Assigning students to classrooms...');
    for (const student of students) {
      // Pick 3 random classrooms for this student
      const shuffled = [...classrooms].sort(() => 0.5 - Math.random());
      const studentClassrooms = shuffled.slice(0, 3);
      
      for (const classroom of studentClassrooms) {
        try {
          // Get current students
          const currentClass = await pb.collection('classes').getOne(classroom.id);
          const currentStudents = currentClass.students || [];
          
          // Add student if not already in
          if (!currentStudents.includes(student.id)) {
            await pb.collection('classes').update(classroom.id, {
              students: [...currentStudents, student.id]
            });
            console.log(`  ✓ Added ${student.name} to ${classroom.name}`);
          }
        } catch (err) {
          console.log(`  ⚠ Error adding student to classroom: ${err.message}`);
        }
      }
    }
    console.log('✅ Students assigned to classrooms\n');

    // Create assignments and materials for each classroom
    console.log('📝 Creating assignments and materials...');
    for (const classroom of classrooms) {
      // Create 1-3 assignments
      const numAssignments = 1 + Math.floor(Math.random() * 3);
      console.log(`  Creating ${numAssignments} assignments for ${classroom.name}...`);
      
      for (let i = 0; i < numAssignments; i++) {
        try {
          const dueDate = new Date();
          dueDate.setDate(dueDate.getDate() + 7 + i * 7); // 1, 2, 3 weeks from now
          
          const assignment = await pb.collection('assignments').create({
            title: `${assignmentTitles[i % assignmentTitles.length]} - ${classroom.name}`,
            description: 'Complete this assignment on time',
            due_date: dueDate.toISOString(),
            max_score: 100,
            class: classroom.id
          });
          console.log(`    ✓ Created assignment: ${assignment.title}`);
          
          // Submit assignment for some students with scores
          const classStudents = await pb.collection('classes').getOne(classroom.id);
          const studentIds = classStudents.students || [];
          
          // 50% of students complete the assignment
          const completedStudents = studentIds.slice(0, Math.floor(studentIds.length / 2));
          
          for (const studentId of completedStudents) {
            try {
              const score = 60 + Math.floor(Math.random() * 40); // Score between 60-100
              await pb.collection('submissions').create({
                assignment: assignment.id,
                student: studentId,
                status: 'completed',
                score: score,
                submitted_at: new Date().toISOString()
              });
            } catch (err) {
              // Submission might already exist
            }
          }
          
        } catch (err) {
          console.log(`    ⚠ Error creating assignment: ${err.message}`);
        }
      }
      
      // Create 1-2 materials
      const numMaterials = 1 + Math.floor(Math.random() * 2);
      console.log(`  Creating ${numMaterials} materials for ${classroom.name}...`);
      
      for (let i = 0; i < numMaterials; i++) {
        try {
          await pb.collection('materials').create({
            title: `${materialTitles[i % materialTitles.length]} - ${classroom.name}`,
            content: 'This is the material content for the course',
            type: 'document',
            class: classroom.id
          });
          console.log(`    ✓ Created material: ${materialTitles[i % materialTitles.length]}`);
        } catch (err) {
          console.log(`    ⚠ Error creating material: ${err.message}`);
        }
      }
    }
    
    console.log('\n🎉 Sample data insertion completed!');
    console.log('\n📊 Summary:');
    console.log(`  - Students: ${students.length}`);
    console.log(`  - Teachers: ${teachers.length}`);
    console.log(`  - Classrooms: ${classrooms.length}`);
    console.log(`  - Each student enrolled in 3 classrooms`);
    console.log(`  - Each classroom has 1-3 assignments and 1-2 materials`);
    console.log(`  - 50% of students completed assignments with scores`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
  }
}

main();
