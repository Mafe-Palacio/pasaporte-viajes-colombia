using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ColombiaTravel.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddSrsTripAndMunicipalityFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Accommodation",
                table: "TripEntries",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "EndDate",
                table: "TripEntries",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "UpdatedAt",
                table: "TripEntries",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.Sql(@"UPDATE ""TripEntries"" SET ""UpdatedAt"" = ""CreatedAt"" WHERE ""UpdatedAt"" IS NULL;");

            migrationBuilder.AlterColumn<DateTime>(
                name: "UpdatedAt",
                table: "TripEntries",
                type: "timestamp with time zone",
                nullable: false,
                oldClrType: typeof(DateTime),
                oldType: "timestamp with time zone",
                oldNullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "WeatherAvgTempC",
                table: "TripEntries",
                type: "numeric(4,1)",
                precision: 4,
                scale: 1,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "WeatherCondition",
                table: "TripEntries",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ThermalFloor",
                table: "Municipalities",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Accommodation",
                table: "TripEntries");

            migrationBuilder.DropColumn(
                name: "EndDate",
                table: "TripEntries");

            migrationBuilder.DropColumn(
                name: "UpdatedAt",
                table: "TripEntries");

            migrationBuilder.DropColumn(
                name: "WeatherAvgTempC",
                table: "TripEntries");

            migrationBuilder.DropColumn(
                name: "WeatherCondition",
                table: "TripEntries");

            migrationBuilder.DropColumn(
                name: "ThermalFloor",
                table: "Municipalities");
        }
    }
}
