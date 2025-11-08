import PocketBase from 'pocketbase';
import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();
const pb = new PocketBase(process.env.POCKETBASE_URL || 'http://127.0.0.1:8090');

async function adminLogin() {
  const adminEmail = process.env.PB_ADMIN_EMAIL;
  const adminPass = process.env.PB_ADMIN_PASS;
  if (!adminEmail || !adminPass) {
    throw new Error('PB_ADMIN_EMAIL/PB_ADMIN_PASS not set');
  }
  const authUrl = `${pb.baseUrl.replace(/\/$/, '')}/api/admins/auth-with-password`;
  const res = await fetch(authUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identity: adminEmail, password: adminPass }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = (data && (data.message || JSON.stringify(data))) || `status ${res.status}`;
    throw new Error(msg);
  }
  const token = data?.token || data?.auth?.token || data?.data?.token;
  if (!token) throw new Error('no token returned from admin auth');
  try {
    pb.authStore.save(token);
    console.log('✅ Admin authenticated');
  } catch (e) { /* ignore */ }
  return true;
}

// ฟังก์ชันสำหรับสร้างวันที่สุ่มในอนาคต
function getRandomFutureDate() {
  const now = new Date();
  const daysFromNow = Math.floor(Math.random() * 60) + 7; // 7-67 วันจากตอนนี้
  const futureDate = new Date(now.getTime() + (daysFromNow * 24 * 60 * 60 * 1000));
  return futureDate.toISOString();
}

// Templates สำหรับ assignments แต่ละวิชา
const assignmentTemplates = {
  'PY2024001': [ // การเขียนโปรแกรม Python
    {
      title: 'งานที่ 1: Python Basics',
      description: 'เขียนโปรแกรม Python พื้นฐาน: ตัวแปร, การควบคุมการทำงาน, และ functions',
      type: 'homework',
      max_score: 100
    },
    {
      title: 'งานที่ 2: Data Structures',
      description: 'สร้างโปรแกรมที่ใช้ Lists, Dictionaries, และ Sets ในการจัดการข้อมูล',
      type: 'project',
      max_score: 150
    },
    {
      title: 'งานที่ 3: File Handling & Modules',
      description: 'เขียนโปรแกรมอ่านไฟล์ CSV และสร้าง modules ของตัวเอง',
      type: 'homework',
      max_score: 120
    }
  ],
  'MATH2024001': [ // คณิตศาสตร์ขั้นสูง
    {
      title: 'แบบฝึกหัด 1: Calculus',
      description: 'โจทย์แคลคูลัส: การหาอนุพันธ์และการประยุกต์ใช้',
      type: 'homework',
      max_score: 100
    },
    {
      title: 'โปรเจค: Mathematical Modeling',
      description: 'สร้างโมเดลทางคณิตศาสตร์สำหรับปัญหาในชีวิตจริง',
      type: 'project',
      max_score: 200
    },
    {
      title: 'แบบฝึกหัด 2: Integration',
      description: 'การหาปริพันธ์และการคำนวณพื้นที่ใต้เส้นโค้ง',
      type: 'homework',
      max_score: 100
    }
  ],
  'DS2024001': [ // วิทยาศาสตร์ข้อมูล
    {
      title: 'Lab 1: Data Cleaning',
      description: 'ทำความสะอาดข้อมูลและการจัดการข้อมูลที่หายไป',
      type: 'lab',
      max_score: 80
    },
    {
      title: 'Project: Data Visualization',
      description: 'สร้าง dashboard แสดงผลข้อมูลด้วย Python และ libraries ต่างๆ',
      type: 'project',
      max_score: 180
    },
    {
      title: 'Assignment: Machine Learning',
      description: 'สร้างโมเดล ML สำหรับการทำนายและวิเคราะห์ผลลัพธ์',
      type: 'homework',
      max_score: 150
    }
  ],
  'PHY2024001': [ // ฟิสิกส์สมัยใหม่
    {
      title: 'การบ้าน 1: Quantum Mechanics',
      description: 'โจทย์เกี่ยวกับฟิสิกส์ควอนตัม และหลักการความไม่แน่นอนของไฮเซนเบิร์ก',
      type: 'homework',
      max_score: 100
    },
    {
      title: 'Lab: Particle Physics Simulation',
      description: 'จำลองการชนกันของอนุภาคและวิเคราะห์ผลลัพธ์',
      type: 'lab',
      max_score: 120
    },
    {
      title: 'Essay: Relativity Theory',
      description: 'เขียนเรียงความเกี่ยวกับทฤษฎีสัมพันธภาพของไอน์สไตน์',
      type: 'homework',
      max_score: 80
    }
  ],
  'WEB2024001': [ // การพัฒนาเว็บแอปพลิเคชัน
    {
      title: 'Project 1: HTML/CSS Website',
      description: 'สร้างเว็บไซต์ responsive ด้วย HTML5 และ CSS3',
      type: 'project',
      max_score: 120
    },
    {
      title: 'Assignment: JavaScript DOM',
      description: 'เขียน JavaScript เพื่อจัดการ DOM และสร้าง interactive elements',
      type: 'homework',
      max_score: 100
    },
    {
      title: 'Final Project: Full-Stack Web App',
      description: 'สร้างเว็บแอปพลิเคชันแบบเต็มรูปแบบด้วย React และ Node.js',
      type: 'project',
      max_score: 200
    }
  ],
  'CHEM2024001': [ // เคมีอินทรีย์
    {
      title: 'Lab Report 1: Synthesis',
      description: 'รายงานการทดลองสังเคราะห์สารประกอบอินทรีย์',
      type: 'lab',
      max_score: 100
    },
    {
      title: 'Assignment: Reaction Mechanisms',
      description: 'วิเคราะห์กลไกปฏิกิริยาของสารประกอบอินทรีย์',
      type: 'homework',
      max_score: 80
    },
    {
      title: 'Project: Drug Design',
      description: 'ศึกษาการออกแบบยาใหม่ด้วยหลักเคมีอินทรีย์',
      type: 'project',
      max_score: 150
    }
  ]
};

// Templates สำหรับ materials แต่ละวิชา
const materialTemplates = {
  'PY2024001': [
    {
      title: 'Python Installation Guide',
      description: 'คู่มือการติดตั้ง Python และ IDE',
      type: 'guide'
    },
    {
      title: 'Python Cheat Sheet',
      description: 'สรุปคำสั่ง Python ที่ใช้บ่อย',
      type: 'reference'
    },
    {
      title: 'Week 1-3: Basic Programming Concepts',
      description: 'เอกสารการเรียนสัปดาห์ที่ 1-3',
      type: 'lecture'
    }
  ],
  'MATH2024001': [
    {
      title: 'Calculus Formula Sheet',
      description: 'สูตรแคลคูลัสที่สำคัญ',
      type: 'reference'
    },
    {
      title: 'Integration Techniques',
      description: 'เทคนิคการหาปริพันธ์แบบต่างๆ',
      type: 'guide'
    },
    {
      title: 'Mathematical Software Tutorial',
      description: 'การใช้ซอฟต์แวร์คณิตศาสตร์',
      type: 'tutorial'
    }
  ],
  'DS2024001': [
    {
      title: 'Data Science Libraries Guide',
      description: 'คู่มือการใช้ Pandas, NumPy, Matplotlib',
      type: 'guide'
    },
    {
      title: 'Sample Datasets',
      description: 'ชุดข้อมูลตัวอย่างสำหรับการฝึกปฏิบัติ',
      type: 'dataset'
    },
    {
      title: 'Machine Learning Algorithms Overview',
      description: 'ภาพรวมอัลกอริทึม Machine Learning',
      type: 'lecture'
    }
  ],
  'PHY2024001': [
    {
      title: 'Quantum Physics Equations',
      description: 'สมการสำคัญในฟิสิกส์ควอนตัม',
      type: 'reference'
    },
    {
      title: 'Physics Simulation Software',
      description: 'ซอฟต์แวร์สำหรับจำลองทางฟิสิกส์',
      type: 'software'
    },
    {
      title: 'Modern Physics Timeline',
      description: 'ไทม์ไลน์การพัฒนาฟิสิกส์สมัยใหม่',
      type: 'reference'
    }
  ],
  'WEB2024001': [
    {
      title: 'Web Development Resources',
      description: 'แหล่งเรียนรู้การพัฒนาเว็บ',
      type: 'guide'
    },
    {
      title: 'JavaScript ES6+ Features',
      description: 'ฟีเจอร์ใหม่ของ JavaScript',
      type: 'reference'
    },
    {
      title: 'React Component Examples',
      description: 'ตัวอย่าง React Components',
      type: 'example'
    }
  ],
  'CHEM2024001': [
    {
      title: 'Organic Chemistry Mechanisms',
      description: 'กลไกปฏิกิริยาเคมีอินทรีย์',
      type: 'reference'
    },
    {
      title: 'Lab Safety Guidelines',
      description: 'คู่มือความปลอดภัยในห้องปฏิบัติการ',
      type: 'guide'
    },
    {
      title: 'Molecular Structure Database',
      description: 'ฐานข้อมูลโครงสร้างโมเลกุล',
      type: 'database'
    }
  ]
};

async function createAssignmentsAndMaterials() {
  try {
    await adminLogin();
    
    console.log('📚 Creating assignments and materials for all classes...');
    
    // ดึงรายชื่อคลาสทั้งหมด
    const classes = await pb.collection('classes').getList(1, 50);
    console.log(`Found ${classes.items.length} classes`);
    
    let assignmentCount = 0;
    let materialCount = 0;
    
    for (const classItem of classes.items) {
      console.log(`\n🏫 Processing class: ${classItem.name} (${classItem.code})`);
      
      // สร้าง Assignments
      const assignments = assignmentTemplates[classItem.code] || [];
      for (const assignment of assignments) {
        try {
          const assignmentRecord = {
            class: classItem.id,
            title: assignment.title,
            description: assignment.description,
            type: assignment.type,
            max_score: assignment.max_score,
            due_date: getRandomFutureDate(),
            is_published: true,
            created: new Date().toISOString()
          };
          
          const newAssignment = await pb.collection('assignments').create(assignmentRecord);
          console.log(`  ✅ Created assignment: ${assignment.title} (Due: ${new Date(assignmentRecord.due_date).toLocaleDateString()})`);
          assignmentCount++;
          
        } catch (error) {
          console.log(`  ❌ Error creating assignment ${assignment.title}:`, error.message);
        }
      }
      
      // สร้าง Materials
      const materials = materialTemplates[classItem.code] || [];
      for (const material of materials) {
        try {
          const materialRecord = {
            class: classItem.id,
            title: material.title,
            description: material.description,
            type: material.type,
            is_published: true,
            created: new Date().toISOString()
          };
          
          const newMaterial = await pb.collection('materials').create(materialRecord);
          console.log(`  ✅ Created material: ${material.title} (${material.type})`);
          materialCount++;
          
        } catch (error) {
          console.log(`  ❌ Error creating material ${material.title}:`, error.message);
        }
      }
      
      // หน่วงเวลาเล็กน้อย
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    
    console.log('\n🎉 Content creation completed!');
    console.log(`📊 Summary:`);
    console.log(`   - Classes processed: ${classes.items.length}`);
    console.log(`   - Assignments created: ${assignmentCount}`);
    console.log(`   - Materials created: ${materialCount}`);
    
    // แสดงสรุปตามวิชา
    console.log('\n📚 Content by class:');
    for (const classItem of classes.items) {
      const assignmentCount = assignmentTemplates[classItem.code]?.length || 0;
      const materialCount = materialTemplates[classItem.code]?.length || 0;
      console.log(`   • ${classItem.name}: ${assignmentCount} assignments, ${materialCount} materials`);
    }
    
  } catch (error) {
    console.error('❌ Main error:', error.message);
  }
}

createAssignmentsAndMaterials();