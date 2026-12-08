
import mongoose from "mongoose";
import SalesTeam from "../models/salesTeamModel.js";
import Customer from "../models/customerModel.js";

// Normalize fields
const normalizeEmail = (email) => email.trim().toLowerCase();
const normalizeEmployeeCode = (code) => code.trim().toUpperCase();

// Validate assigned customer IDs
const validateCustomerIds = async (customerIds) => {
  if (!Array.isArray(customerIds)) {
    throw new Error("assignedCustomers must be an array");
  }

  if (customerIds.some((id) => !mongoose.isValidObjectId(id))) {
    throw new Error("One or more customer IDs are invalid");
  }

  const uniqueIds = [...new Set(customerIds.map(String))];

  const count = await Customer.countDocuments({
    _id: { $in: uniqueIds },
  });

  if (count !== uniqueIds.length) {
    throw new Error("One or more customers do not exist");
  }

  return uniqueIds;
};

// Create sales team member
export const createSalesTeamMember = async (req, res) => {
  try {
    const {
      employeeCode,
      name,
      email,
      phone,
      territory,
      designation,
      monthlyTarget,
      assignedCustomers = [],
      joinedAt,
      status = "Active",
    } = req.body;

    if (
      typeof employeeCode !== "string" ||
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof phone !== "string" ||
      !employeeCode.trim() ||
      !name.trim() ||
      !email.trim() ||
      !phone.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Employee code, name, email and phone are required",
      });
    }

    const normalizedEmail = normalizeEmail(email);
    const normalizedCode = normalizeEmployeeCode(employeeCode);
    const target =
      monthlyTarget === undefined ? 0 : Number(monthlyTarget);

    if (!Number.isFinite(target) || target < 0) {
      return res.status(400).json({
        success: false,
        message: "Monthly target must be a non-negative number",
      });
    }

    // Check email and employee code separately for clearer errors
    const existingEmail = await SalesTeam.findOne({
      email: normalizedEmail,
    }).lean();

    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered to a sales team member",
      });
    }

    const existingCode = await SalesTeam.findOne({
      employeeCode: normalizedCode,
    }).lean();

    if (existingCode) {
      return res.status(409).json({
        success: false,
        message: "This employee code is already in use",
      });
    }

    const customerIds = await validateCustomerIds(assignedCustomers);

    const member = await SalesTeam.create({
      employeeCode: normalizedCode,
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      territory: territory?.trim(),
      designation: designation?.trim(),
      monthlyTarget: target,
      assignedCustomers: customerIds,
      joinedAt,
      status,
    });

    return res.status(201).json({
      success: true,
      message: "Sales team member created successfully",
      data: member,
    });
  } catch (error) {
    if (error.code === 11000) {
      const duplicateField = Object.keys(error.keyPattern || {})[0];

      return res.status(409).json({
        success: false,
        message:
          duplicateField === "email"
            ? "This email is already registered"
            : duplicateField === "employeeCode"
              ? "This employee code is already in use"
              : "A duplicate unique field already exists",
        field: duplicateField || null,
      });
    }

    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// Get all sales team members
export const getSalesTeam = async (req, res) => {
  try {
    const members = await SalesTeam.find()
      .populate("assignedCustomers", "name company phone")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: members.length,
      data: members,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get one sales team member
export const getSalesTeamMemberById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid sales team member ID",
      });
    }

    const member = await SalesTeam.findById(req.params.id)
      .populate("assignedCustomers", "name company phone");

    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Sales team member not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: member,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Update sales team member
export const updateSalesTeamMember = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid sales team member ID",
      });
    }

    const member = await SalesTeam.findById(req.params.id);

    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Sales team member not found",
      });
    }

    const {
      employeeCode,
      name,
      email,
      phone,
      territory,
      designation,
      monthlyTarget,
      assignedCustomers,
      joinedAt,
      status,
    } = req.body;

    if (employeeCode !== undefined) {
      if (typeof employeeCode !== "string" || !employeeCode.trim()) {
        return res.status(400).json({
          success: false,
          message: "Employee code cannot be empty",
        });
      }

      const normalizedCode = normalizeEmployeeCode(employeeCode);

      const duplicateCode = await SalesTeam.findOne({
        employeeCode: normalizedCode,
        _id: { $ne: member._id },
      }).lean();

      if (duplicateCode) {
        return res.status(409).json({
          success: false,
          message: "This employee code is already in use",
        });
      }

      member.employeeCode = normalizedCode;
    }

    if (email !== undefined) {
      if (typeof email !== "string" || !email.trim()) {
        return res.status(400).json({
          success: false,
          message: "Email cannot be empty",
        });
      }

      const normalizedEmail = normalizeEmail(email);

      const duplicateEmail = await SalesTeam.findOne({
        email: normalizedEmail,
        _id: { $ne: member._id },
      }).lean();

      if (duplicateEmail) {
        return res.status(409).json({
          success: false,
          message: "This email is already registered",
        });
      }

      member.email = normalizedEmail;
    }

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Name cannot be empty",
        });
      }
      member.name = name.trim();
    }

    if (phone !== undefined) {
      if (typeof phone !== "string" || !phone.trim()) {
        return res.status(400).json({
          success: false,
          message: "Phone cannot be empty",
        });
      }
      member.phone = phone.trim();
    }

    if (territory !== undefined) member.territory = territory?.trim();
    if (designation !== undefined) member.designation = designation?.trim();
    if (joinedAt !== undefined) member.joinedAt = joinedAt;
    if (status !== undefined) member.status = status;

    if (monthlyTarget !== undefined) {
      const target = Number(monthlyTarget);

      if (!Number.isFinite(target) || target < 0) {
        return res.status(400).json({
          success: false,
          message: "Monthly target must be a non-negative number",
        });
      }

      member.monthlyTarget = target;
    }

    if (assignedCustomers !== undefined) {
      member.assignedCustomers =
        await validateCustomerIds(assignedCustomers);
    }

    await member.save();

    await member.populate("assignedCustomers", "name company phone");

    return res.status(200).json({
      success: true,
      message: "Sales team member updated successfully",
      data: member,
    });
  } catch (error) {
    if (error.code === 11000) {
      const duplicateField = Object.keys(error.keyPattern || {})[0];

      return res.status(409).json({
        success: false,
        message:
          duplicateField === "email"
            ? "This email is already registered"
            : duplicateField === "employeeCode"
              ? "This employee code is already in use"
              : "A duplicate unique field already exists",
        field: duplicateField || null,
      });
    }

    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// Delete sales team member
export const deleteSalesTeamMember = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid sales team member ID",
      });
    }

    const member = await SalesTeam.findByIdAndDelete(req.params.id);

    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Sales team member not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Sales team member deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
