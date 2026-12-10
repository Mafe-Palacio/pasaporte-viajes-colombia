using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ColombiaTravel.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddTripTravelersCount : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "TravelersCount",
                table: "TripEntries",
                type: "integer",
                nullable: false,
                defaultValue: 1);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "TravelersCount",
                table: "TripEntries");
        }
    }
}
