using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace ColombiaTravel.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddTripTagsAndCompanions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<List<string>>(
                name: "Companions",
                table: "TripEntries",
                type: "text[]",
                nullable: false,
                defaultValueSql: "'{}'::text[]");

            migrationBuilder.CreateTable(
                name: "TravelTags",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Name = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    Icon = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    DisplayOrder = table.Column<int>(type: "integer", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TravelTags", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "TripEntryTags",
                columns: table => new
                {
                    TripEntryId = table.Column<Guid>(type: "uuid", nullable: false),
                    TravelTagId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TripEntryTags", x => new { x.TripEntryId, x.TravelTagId });
                    table.ForeignKey(
                        name: "FK_TripEntryTags_TravelTags_TravelTagId",
                        column: x => x.TravelTagId,
                        principalTable: "TravelTags",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_TripEntryTags_TripEntries_TripEntryId",
                        column: x => x.TripEntryId,
                        principalTable: "TripEntries",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_TravelTags_Code",
                table: "TravelTags",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_TripEntryTags_TravelTagId",
                table: "TripEntryTags",
                column: "TravelTagId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "TripEntryTags");

            migrationBuilder.DropTable(
                name: "TravelTags");

            migrationBuilder.DropColumn(
                name: "Companions",
                table: "TripEntries");
        }
    }
}
