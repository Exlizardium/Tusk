using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Tusk.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddUploadLimit : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Attachments_UploadedById",
                table: "Attachments");

            migrationBuilder.AddColumn<DateTime>(
                name: "UploadLimitDoubledUntil",
                table: "AspNetUsers",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Attachments_UploadedById_CreatedAt",
                table: "Attachments",
                columns: new[] { "UploadedById", "CreatedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Attachments_UploadedById_CreatedAt",
                table: "Attachments");

            migrationBuilder.DropColumn(
                name: "UploadLimitDoubledUntil",
                table: "AspNetUsers");

            migrationBuilder.CreateIndex(
                name: "IX_Attachments_UploadedById",
                table: "Attachments",
                column: "UploadedById");
        }
    }
}
