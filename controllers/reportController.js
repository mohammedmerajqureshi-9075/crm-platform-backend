
import Customer from "../models/customerModel.js";
import Product from "../models/productModel.js";
import Invoice from "../models/invoiceModel.js";
import Payment from "../models/paymentModel.js";
import SalesTeam from "../models/salesTeamModel.js";

const roundMoney = (value) =>
  Math.round((value + Number.EPSILON) * 100) / 100;

// Dashboard summary
export const getDashboardReport = async (req, res) => {
  try {
    const [
      totalCustomers,
      activeProducts,
      totalInvoices,
      activeSalesMembers,
      invoiceTotals,
      paymentTotals,
      recentInvoices,
    ] = await Promise.all([
      Customer.countDocuments(),
      Product.countDocuments({ status: "Active" }),
      Invoice.countDocuments({ status: { $ne: "Cancelled" } }),
      SalesTeam.countDocuments({ status: "Active" }),

      Invoice.aggregate([
        { $match: { status: { $ne: "Cancelled" } } },
        {
          $group: {
            _id: null,
            invoicedAmount: { $sum: "$totalAmount" },
            paidAmount: { $sum: "$amountPaid" },
          },
        },
      ]),

      Payment.aggregate([
        { $match: { status: "Completed" } },
        {
          $group: {
            _id: null,
            completedAmount: { $sum: "$amount" },
            paymentCount: { $sum: 1 },
          },
        },
      ]),

      Invoice.find({ status: { $ne: "Cancelled" } })
        .populate("customer", "name company")
        .sort({ createdAt: -1 })
        .limit(5)
        .select("invoiceNumber customer totalAmount paymentStatus status issueDate"),
    ]);

    const invoiceSummary = invoiceTotals[0] || {
      invoicedAmount: 0,
      paidAmount: 0,
    };

    const paymentSummary = paymentTotals[0] || {
      completedAmount: 0,
      paymentCount: 0,
    };

    return res.status(200).json({
      success: true,
      data: {
        totalCustomers,
        activeProducts,
        totalInvoices,
        activeSalesMembers,
        invoicedAmount: roundMoney(invoiceSummary.invoicedAmount),
        invoicePaidAmount: roundMoney(invoiceSummary.paidAmount),
        outstandingAmount: roundMoney(
          Math.max(
            0,
            invoiceSummary.invoicedAmount - invoiceSummary.paidAmount
          )
        ),
        recordedPayments: roundMoney(paymentSummary.completedAmount),
        completedPaymentCount: paymentSummary.paymentCount,
        recentInvoices,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to generate dashboard report",
    });
  }
};

// Month-wise sales report for the current calendar year
export const getSalesReport = async (req, res) => {
  try {
    const year = new Date().getFullYear();
    const startDate = new Date(Date.UTC(year, 0, 1));
    const endDate = new Date(Date.UTC(year + 1, 0, 1));

    const monthlySales = await Invoice.aggregate([
      {
        $match: {
          status: { $nin: ["Draft", "Cancelled"] },
          issueDate: { $gte: startDate, $lt: endDate },
        },
      },
      {
        $group: {
          _id: { $month: "$issueDate" },
          invoiceCount: { $sum: 1 },
          salesAmount: { $sum: "$totalAmount" },
          paidAmount: { $sum: "$amountPaid" },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const monthNames = [
      "January", "February", "March", "April",
      "May", "June", "July", "August",
      "September", "October", "November", "December",
    ];

    const report = monthNames.map((month, index) => {
      const result = monthlySales.find((item) => item._id === index + 1);

      return {
        month,
        invoiceCount: result?.invoiceCount || 0,
        salesAmount: roundMoney(result?.salesAmount || 0),
        paidAmount: roundMoney(result?.paidAmount || 0),
      };
    });

    return res.status(200).json({
      success: true,
      year,
      data: report,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to generate sales report",
    });
  }
};

// Payment summary
export const getPaymentsReport = async (req, res) => {
  try {
    const summary = await Payment.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          amount: { $sum: "$amount" },
        },
      },
    ]);

    const completed = summary.find(
      (item) => item._id === "Completed"
    ) || { count: 0, amount: 0 };

    const reversed = summary.find(
      (item) => item._id === "Reversed"
    ) || { count: 0, amount: 0 };

    return res.status(200).json({
      success: true,
      data: {
        completed: {
          count: completed.count,
          amount: roundMoney(completed.amount),
        },
        reversed: {
          count: reversed.count,
          amount: roundMoney(reversed.amount),
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to generate payments report",
    });
  }
};

// Top-selling products by quantity on non-cancelled invoices
export const getTopProductsReport = async (req, res) => {
  try {
    const products = await Invoice.aggregate([
      { $match: { status: { $ne: "Cancelled" } } },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.product",
          productName: { $first: "$items.productName" },
          sku: { $first: "$items.sku" },
          totalQuantity: { $sum: "$items.quantity" },
          salesAmount: { $sum: "$items.lineTotal" },
        },
      },
      { $sort: { totalQuantity: -1 } },
      { $limit: 10 },
      {
        $project: {
          _id: 0,
          productId: "$_id",
          productName: 1,
          sku: 1,
          totalQuantity: 1,
          salesAmount: { $round: ["$salesAmount", 2] },
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to generate top products report",
    });
  }
};
