using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace ColombiaTravel.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddPassportMilestonesAndStamps : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PassportMilestones",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Code = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    Category = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    Title = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Subtitle = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    StampCode = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    RuleType = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    TargetValue = table.Column<int>(type: "integer", nullable: false),
                    DisplayOrder = table.Column<int>(type: "integer", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PassportMilestones", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "UserPassportStamps",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    MilestoneId = table.Column<int>(type: "integer", nullable: true),
                    DepartmentId = table.Column<string>(type: "text", nullable: true),
                    StampKey = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    UnlockedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    SeenAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UserPassportStamps", x => x.Id);
                    table.ForeignKey(
                        name: "FK_UserPassportStamps_Departments_DepartmentId",
                        column: x => x.DepartmentId,
                        principalTable: "Departments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_UserPassportStamps_PassportMilestones_MilestoneId",
                        column: x => x.MilestoneId,
                        principalTable: "PassportMilestones",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_UserPassportStamps_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_PassportMilestones_Code",
                table: "PassportMilestones",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserPassportStamps_DepartmentId",
                table: "UserPassportStamps",
                column: "DepartmentId");

            migrationBuilder.CreateIndex(
                name: "IX_UserPassportStamps_MilestoneId",
                table: "UserPassportStamps",
                column: "MilestoneId");

            migrationBuilder.CreateIndex(
                name: "IX_UserPassportStamps_UserId_SeenAt",
                table: "UserPassportStamps",
                columns: new[] { "UserId", "SeenAt" });

            migrationBuilder.CreateIndex(
                name: "IX_UserPassportStamps_UserId_StampKey",
                table: "UserPassportStamps",
                columns: new[] { "UserId", "StampKey" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "UserPassportStamps");

            migrationBuilder.DropTable(
                name: "PassportMilestones");
        }
    }
}
