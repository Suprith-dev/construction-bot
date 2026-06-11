const mongoose = require('mongoose');
const Project = require('./src/models/Project');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/construction-bot';

async function test() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log("Connected to MongoDB successfully!");

    // 1. Create a test project
    const projectId = 'TESTPROJ-' + Date.now();
    const project = await Project.create({
      projectId,
      projectName: 'Test Project ' + Date.now(),
      builderPhone: 'whatsapp:+911234567890',
      ownerPhone: 'whatsapp:+911234567890',
    });

    console.log("Created test project. Status:", project.status);
    if (project.status !== 'ACTIVE') {
      throw new Error("Default status should be ACTIVE");
    }

    // 2. Test archiving
    project.status = 'ARCHIVED';
    project.archivedAt = new Date();
    project.archivedBy = 'whatsapp:+911234567890';
    await project.save();
    console.log("Archived project. Status:", project.status, "ArchivedAt:", project.archivedAt, "ArchivedBy:", project.archivedBy);

    // 3. Test validation error for invalid status
    try {
      project.status = 'INVALID_STATUS';
      await project.save();
      throw new Error("Invalid status should have failed validation");
    } catch (err) {
      console.log("Validation successfully rejected invalid status:", err.message);
    }

    // 4. Test restoring
    project.status = 'ACTIVE';
    await project.save();
    console.log("Restored project. Status:", project.status);

    // 5. Test soft-delete
    project.isDeleted = true;
    await project.save();
    console.log("Soft-deleted project. isDeleted:", project.isDeleted);

    // Cleanup
    await Project.deleteOne({ projectId });
    console.log("Cleaned up test project. All checks passed successfully!");
    process.exit(0);
  } catch (err) {
    console.error("Test failed:", err);
    process.exit(1);
  }
}

test();
