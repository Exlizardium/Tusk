using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Tusk.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddAppearance : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "ColorMode",
                table: "AspNetUsers",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "ColorTheme",
                table: "AspNetUsers",
                type: "integer",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ColorMode",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "ColorTheme",
                table: "AspNetUsers");
        }
    }
}
